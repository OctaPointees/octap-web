import { useMemo, useState, type ReactNode } from 'react';
import type { RequestLogErrorGroup } from '@octap/internal-sdk';
import { createColumnHelper, Table } from '@octap/shared/components';
import { SeriesChart } from '@octap/shared/components/charts';
import {
  ERROR_RATE_WATCH,
  fmtLatency,
  fmtPercentiles,
  fmtRate,
  statusTone,
  useRequestLogErrors,
  useRequestLogTimeseries,
  type RequestLogScope,
  type RequestLogSource,
  type RequestLogSummaryBase,
} from '@octap/shared/request-log';
import { Card } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { fmtBucket, fmtMoment } from '../domain/requestLog';
import { LogError } from './LogError';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

/** The chart's bar width in words: Core's interval code, such as `1h`, is not for people. */
function barEvery(interval: string): string {
  switch (interval) {
    case '1m':
      return t('request-log.overview.barEveryMinute');
    case '5m':
      return t('request-log.overview.barEvery5Minutes');
    case '15m':
      return t('request-log.overview.barEvery15Minutes');
    case '1h':
      return t('request-log.overview.barEveryHour');
    default:
      return t('request-log.overview.barEveryDay');
  }
}

type Totals = RequestLogSummaryBase['totals'];
type RouteStats = RequestLogSummaryBase['byRoute'][number];
type KeyStats = RequestLogSummaryBase['byCredential'][number];

const rateClass = (rate: number) => (rate >= ERROR_RATE_WATCH ? 'font-semibold text-error' : '');

/** One figure of the summary. With `status`, it filters the page's calls to it, and shows when it does. */
function Figure({
  label,
  value,
  sub,
  status,
  current,
  onStatus,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  status?: string;
  current: string;
  onStatus: (status: string) => void;
}) {
  const body = (
    <>
      <span className="text-xs opacity-65">{label}</span>
      <span className="text-xl font-semibold tabular-nums">{value}</span>
      {sub && <span className="truncate text-xs opacity-60">{sub}</span>}
    </>
  );
  const box = 'flex min-w-0 flex-col gap-0.5 rounded-field px-3 py-2 text-left';
  if (status === undefined) return <div className={box}>{body}</div>;
  // Every call is the default: that figure never reads as a chosen filter, it only clears one.
  const on = status !== '' && current === status;
  return (
    <button
      type="button"
      aria-pressed={on}
      title={
        on || status === ''
          ? t('request-log.overview.showEveryCall')
          : t('request-log.overview.showTheseCalls')
      }
      // A figure that filters says so: it lights up while its calls are the ones listed.
      className={cn(
        box,
        'transition-colors hover:bg-base-200',
        on && 'bg-primary/8 ring-1 ring-primary/60 hover:bg-primary/12',
      )}
      onClick={() => onStatus(on ? '' : status)}
    >
      {body}
    </button>
  );
}

/**
 * Calls, errors and latency in the window, the calls over time and the errors by endpoint, in one
 * compact card above the list of calls, which is what the page is for. Calls, Succeeded and Errors
 * filter the list; latency only reads.
 */
export function Summary({
  totals,
  source,
  scope,
  status,
  onStatus,
  onOpen,
}: {
  totals: Totals;
  source: RequestLogSource;
  scope: RequestLogScope;
  status: string;
  onStatus: (status: string) => void;
  onOpen: (requestId: string) => void;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="grid grid-cols-2 gap-1 self-start">
          <Figure
            label={t('request-log.overview.requests')}
            value={fmtNumber(totals.requests)}
            sub={t('request-log.overview.inThisPeriodAndFilter')}
            status=""
            current={status}
            onStatus={onStatus}
          />
          <Figure
            label={t('request-log.overview.succeeded')}
            value={fmtNumber(totals.succeeded)}
            sub={
              totals.requests
                ? t('request-log.overview.valueOfCalls', {
                    value: fmtRate(totals.succeeded / totals.requests),
                  })
                : undefined
            }
            status="succeeded"
            current={status}
            onStatus={onStatus}
          />
          <Figure
            label={t('request-log.overview.errorRate')}
            value={<span className={rateClass(totals.errorRate)}>{fmtRate(totals.errorRate)}</span>}
            sub={`${fmtNumber(totals.clientErrors)} 4xx · ${fmtNumber(totals.serverErrors)} 5xx`}
            status="failed"
            current={status}
            onStatus={onStatus}
          />
          <Figure
            label={t('request-log.overview.latencyP95')}
            value={fmtLatency(totals.latencyMs.p95)}
            sub={`p50 ${fmtLatency(totals.latencyMs.p50)} · p99 ${fmtLatency(totals.latencyMs.p99)}`}
            current={status}
            onStatus={onStatus}
          />
        </div>
        <TrafficChart source={source} scope={scope} />
      </div>
      <ErrorGroups source={source} scope={scope} onOpen={onOpen} />
    </Card>
  );
}

function TrafficChart({ source, scope }: { source: RequestLogSource; scope: RequestLogScope }) {
  const series = useRequestLogTimeseries(source, scope);
  const data =
    series.data?.buckets.map((bucket) => ({
      label: fmtBucket(bucket.start, series.data.interval),
      values: [bucket.succeeded, bucket.clientErrors, bucket.serverErrors],
    })) ?? [];
  return (
    <div className="min-w-0">
      <SeriesChart
        data={data}
        series={[
          { name: t('request-log.overview.succeeded'), type: 'bar' },
          { name: '4xx', type: 'bar' },
          { name: '5xx', type: 'bar' },
        ]}
        label={t('request-log.overview.callsOverTime')}
        height={132}
        loading={!series.data}
        error={series.error}
        onRetry={() => void series.refetch()}
        emptyMessage={t('request-log.overview.noCallsInThisPeriod')}
      />
      {series.data && (
        <p className="mt-1 text-xs opacity-60">
          {t('request-log.overview.callsOverTime')} · {barEvery(series.data.interval)}
        </p>
      )}
    </div>
  );
}

/** Errors folded to their three biggest groups, one line each, with the rest a click away. */
const ERRORS_SHOWN = 3;

function ErrorGroups({
  source,
  scope,
  onOpen,
}: {
  source: RequestLogSource;
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  const errors = useRequestLogErrors(source, scope);
  const [all, setAll] = useState(false);
  if (errors.error)
    return (
      <LogError
        error={errors.error}
        what={t('request-log.logError.theErrors')}
        onRetry={() => void errors.refetch()}
      />
    );
  if (!errors.data) return null;
  const groups = all ? errors.data : errors.data.slice(0, ERRORS_SHOWN);
  return (
    <div className="border-t border-base-200 pt-2">
      <div className="flex items-center justify-between gap-2 px-1 pb-1">
        <span className="text-xs font-medium opacity-70">
          {errors.data.length === 0
            ? t('request-log.overview.noFailedCallsInThisPeriod')
            : t('request-log.overview.errorGroups', { count: errors.data.length })}
        </span>
        {errors.data.length > ERRORS_SHOWN && (
          <button
            type="button"
            className="link text-xs opacity-70 hover:opacity-100"
            onClick={() => setAll((value) => !value)}
          >
            {all
              ? t('request-log.overview.showFewer')
              : t('request-log.overview.showAllErrors', { count: errors.data.length })}
          </button>
        )}
      </div>
      {groups.length > 0 && (
        <ul className={cn('flex flex-col', all && 'max-h-60 overflow-y-auto')}>
          {groups.map((group: RequestLogErrorGroup) => (
            <li key={`${group.method}-${group.route}-${group.statusCode}-${group.errorCode}`}>
              <button
                type="button"
                title={t('request-log.overview.openTheLastOne')}
                className="flex w-full items-center gap-2 rounded-field px-1 py-1 text-left text-sm hover:bg-base-200"
                onClick={() => onOpen(group.lastRequestId)}
              >
                <span className={cn('badge badge-soft badge-sm', statusTone(group.statusCode))}>
                  {group.statusCode}
                </span>
                <span className="min-w-0 shrink truncate font-mono text-xs">
                  {group.method} {group.route}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs opacity-60">
                  {group.errorCode ?? group.errorMessage ?? t('request-log.overview.noErrorCode')}
                </span>
                <span className="hidden shrink-0 text-xs opacity-50 md:inline">
                  {t('request-log.overview.lastLastseenat', {
                    lastSeenAt: fmtMoment(group.lastSeenAt),
                  })}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  ×{fmtNumber(group.count)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const routeColumn = createColumnHelper<RouteStats>();
const keyColumn = createColumnHelper<KeyStats>();
const right = (text: string, className?: string) => (
  <span className={cn('block text-right tabular-nums', className)}>{text}</span>
);

/** The busiest endpoints and keys, with their error rate, to spot an integration in trouble. */
export function Busiest({ summary }: { summary: RequestLogSummaryBase }) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const shared = useMemo(
    () => ({
      requests: { header: () => right(t('request-log.overview.calls')), size: 80 },
      errorRate: { header: () => right(t('request-log.overview.errorRate')), size: 80 },
      latency: { header: () => right(t('request-log.overview.latency')), size: 170 },
    }),
    [t],
  );
  const routeColumns = useMemo(
    () => [
      routeColumn.accessor('route', {
        header: t('request-log.overview.endpoint'),
        size: 260,
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            <span className="font-semibold">{row.original.method}</span> {row.original.route}
          </span>
        ),
      }),
      routeColumn.accessor('requests', {
        ...shared.requests,
        cell: ({ getValue }) => right(fmtNumber(getValue())),
      }),
      routeColumn.accessor('errorRate', {
        ...shared.errorRate,
        cell: ({ getValue }) => right(fmtRate(getValue()), rateClass(getValue())),
      }),
      routeColumn.accessor((row) => row.latencyMs.p95 ?? 0, {
        id: 'latency',
        ...shared.latency,
        cell: ({ row }) => right(fmtPercentiles(row.original.latencyMs), 'text-xs'),
      }),
    ],
    [shared, t],
  );
  const keyColumns = useMemo(
    () => [
      keyColumn.accessor((row) => row.credential.name, {
        id: 'key',
        header: t('request-log.overview.apiKey'),
        size: 260,
        cell: ({ row }) => (
          <span className="truncate">
            {row.original.credential.name}{' '}
            <code className="font-mono text-xs opacity-60">
              {row.original.credential.keyPrefix}…
            </code>
          </span>
        ),
      }),
      keyColumn.accessor('requests', {
        ...shared.requests,
        cell: ({ getValue }) => right(fmtNumber(getValue())),
      }),
      keyColumn.accessor('errorRate', {
        ...shared.errorRate,
        cell: ({ getValue }) => right(fmtRate(getValue()), rateClass(getValue())),
      }),
      keyColumn.accessor((row) => row.latencyMs.p95 ?? 0, {
        id: 'latency',
        ...shared.latency,
        cell: ({ row }) => right(fmtPercentiles(row.original.latencyMs), 'text-xs'),
      }),
    ],
    [shared, t],
  );
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="flex min-w-0 flex-col gap-2">
        <h2 className="font-semibold">{t('request-log.overview.busiestEndpoints')}</h2>
        <Table
          data={summary.byRoute}
          columns={routeColumns}
          emptyMessage={t('request-log.overview.noCalls')}
        />
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <h2 className="font-semibold">{t('request-log.overview.busiestApiKeys')}</h2>
        <Table
          data={summary.byCredential}
          columns={keyColumns}
          emptyMessage={t('request-log.overview.noCalls')}
        />
      </section>
    </div>
  );
}

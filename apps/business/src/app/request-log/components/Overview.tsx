import { useMemo } from 'react';
import { Gauge, Lightning, WarningOctagon, CheckCircle } from 'phosphor-react';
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
import { Card, StatCard } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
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

/** Calls, errors and latency in the window. */
export function Totals({ totals }: { totals: Totals }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        label={t('request-log.overview.requests')}
        tone="blue"
        value={fmtNumber(totals.requests)}
        icon={Lightning}
        hint={t('request-log.overview.inThisPeriodAndFilter')}
      />
      <StatCard
        label={t('request-log.overview.succeeded')}
        tone="green"
        value={fmtNumber(totals.succeeded)}
        icon={CheckCircle}
        hint={
          totals.requests
            ? t('request-log.overview.valueOfCalls', {
                value: fmtRate(totals.succeeded / totals.requests),
              })
            : undefined
        }
      />
      <StatCard
        label={t('request-log.overview.errorRate')}
        tone="red"
        value={<span className={rateClass(totals.errorRate)}>{fmtRate(totals.errorRate)}</span>}
        icon={WarningOctagon}
        hint={`${fmtNumber(totals.clientErrors)} 4xx · ${fmtNumber(totals.serverErrors)} 5xx`}
      />
      <StatCard
        label={t('request-log.overview.latencyP95')}
        tone="amber"
        value={fmtLatency(totals.latencyMs.p95)}
        icon={Gauge}
        hint={`p50 ${fmtLatency(totals.latencyMs.p50)} · p99 ${fmtLatency(totals.latencyMs.p99)}`}
      />
    </div>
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
    <Card title={t('request-log.overview.callsOverTime')} className="min-w-0 lg:col-span-2">
      <SeriesChart
        data={data}
        series={[
          { name: t('request-log.overview.succeeded'), type: 'bar' },
          { name: '4xx', type: 'bar' },
          { name: '5xx', type: 'bar' },
        ]}
        label={t('request-log.overview.callsOverTime')}
        height={240}
        loading={!series.data}
        error={series.error}
        onRetry={() => void series.refetch()}
        emptyMessage={t('request-log.overview.noCallsInThisPeriod')}
      />
      {series.data && <p className="mt-2 text-xs opacity-60">{barEvery(series.data.interval)}</p>}
    </Card>
  );
}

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
  return (
    <Card title={t('request-log.overview.errors')} className="min-w-0">
      <p className="-mt-3 mb-3 text-xs opacity-60">
        {t('request-log.overview.failedCallsByEndpointAndError')}
      </p>
      {errors.error ? (
        <LogError
          error={errors.error}
          what={t('request-log.logError.theErrors')}
          onRetry={() => void errors.refetch()}
        />
      ) : !errors.data ? (
        <Loader variant="loading2" size="md" block className="min-h-32" />
      ) : errors.data.length === 0 ? (
        <p className="py-8 text-center text-sm opacity-60">
          {t('request-log.overview.noFailedCallsInThisPeriod')}
        </p>
      ) : (
        <ul className="-mx-2 flex max-h-72 flex-col divide-y divide-base-200 overflow-y-auto">
          {errors.data.map((group: RequestLogErrorGroup) => (
            <li key={`${group.method}-${group.route}-${group.statusCode}-${group.errorCode}`}>
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 rounded-field px-2 py-2 text-left hover:bg-base-200"
                onClick={() => onOpen(group.lastRequestId)}
              >
                <span className="flex items-center gap-2 text-sm">
                  <span className={cn('badge badge-soft badge-sm', statusTone(group.statusCode))}>
                    {group.statusCode}
                  </span>
                  <span className="min-w-0 truncate font-mono text-xs">
                    {group.method} {group.route}
                  </span>
                  <span className="ml-auto shrink-0 font-semibold tabular-nums">
                    ×{fmtNumber(group.count)}
                  </span>
                </span>
                <span className="truncate font-mono text-xs opacity-70">
                  {group.errorCode ?? group.errorMessage ?? t('request-log.overview.noErrorCode')}
                </span>
                <span className="text-xs opacity-50">
                  {t('request-log.overview.lastLastseenat', {
                    lastSeenAt: fmtMoment(group.lastSeenAt),
                  })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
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

/** The traffic chart and grouped errors, above the page's tabs. */
export function Overview({
  source,
  scope,
  onOpen,
}: {
  source: RequestLogSource;
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <TrafficChart source={source} scope={scope} />
      <ErrorGroups source={source} scope={scope} onOpen={onOpen} />
    </div>
  );
}

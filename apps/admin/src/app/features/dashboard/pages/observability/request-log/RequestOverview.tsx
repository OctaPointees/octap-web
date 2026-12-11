import { useMemo } from 'react';
import { Gauge, Lightning, WarningOctagon } from 'phosphor-react';
import type {
  PlatformObservabilityRequestLogSummaryResponse,
  PlatformRequestLogErrorGroup,
} from '@octap/internal-sdk';
import { SeriesChart } from '@octap/shared/components/charts';
import { createColumnHelper } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  ERROR_RATE_WATCH,
  fmtBucket,
  fmtLatency,
  fmtMoment,
  fmtNumber,
  fmtPercentiles,
  fmtRate,
  statusTone,
} from '../domain';
import {
  useRequestLogErrors,
  useRequestLogSummary,
  useRequestLogTimeseries,
  type RequestLogScope,
} from '../hooks';
import { ErrorState, Figure, FigureGroup, Loading, Panel, Section } from '../components/Bits';
import { Right, TableCard } from '@/components/shared/TableCard';

type Summary = PlatformObservabilityRequestLogSummaryResponse;
type OrganizationStats = Summary['byOrganization'][number];
type CredentialStats = Summary['byCredential'][number];

const rateTone = (rate: number) => (rate >= ERROR_RATE_WATCH ? 'text-error font-semibold' : '');

/** Calls, errors and latency for the scope: the figures in the left column. */
export function Totals({ totals }: { totals: Summary['totals'] }) {
  return (
    <>
      <FigureGroup icon={Lightning} title="Traffic">
        <Figure label="Requests" value={fmtNumber(totals.requests)} />
        <Figure label="Succeeded" value={fmtNumber(totals.succeeded)} tone="good" />
      </FigureGroup>
      <FigureGroup icon={WarningOctagon} title="Errors">
        <Figure
          label="Error rate"
          value={fmtRate(totals.errorRate)}
          tone={totals.errorRate >= ERROR_RATE_WATCH ? 'error' : undefined}
        />
        <Figure
          label="4xx · 5xx"
          value={`${fmtNumber(totals.clientErrors)} · ${fmtNumber(totals.serverErrors)}`}
          tone={totals.serverErrors > 0 ? 'warning' : undefined}
        />
      </FigureGroup>
      <FigureGroup icon={Gauge} title="Latency">
        <Figure label="p50" value={fmtLatency(totals.latencyMs.p50)} />
        <Figure
          label="p95"
          value={fmtLatency(totals.latencyMs.p95)}
          note={`p99 ${fmtLatency(totals.latencyMs.p99)}`}
        />
      </FigureGroup>
    </>
  );
}

function TrafficChart({ scope }: { scope: RequestLogScope }) {
  const series = useRequestLogTimeseries(scope);
  const data =
    series.data?.buckets.map((bucket) => ({
      label: fmtBucket(bucket.start, series.data.interval),
      values: [bucket.succeeded, bucket.clientErrors, bucket.serverErrors],
    })) ?? [];
  return (
    <Panel
      title="Calls over time"
      description={
        series.data ? `One bar every ${series.data.interval}, in your time zone.` : undefined
      }
      className="2xl:col-span-2"
    >
      <SeriesChart
        data={data}
        series={[
          { name: 'Succeeded', type: 'bar' },
          { name: '4xx', type: 'bar' },
          { name: '5xx', type: 'bar' },
        ]}
        label="Calls over time"
        height={240}
        loading={!series.data}
        error={series.error}
        onRetry={() => void series.refetch()}
        emptyMessage="No calls in this period."
      />
    </Panel>
  );
}

function ErrorGroups({
  scope,
  onOpen,
}: {
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
}) {
  const errors = useRequestLogErrors(scope);
  return (
    <Panel
      title="Grouped errors"
      description="Failed calls by endpoint and error, most frequent first."
    >
      {errors.error ? (
        <ErrorState error={errors.error} what="the errors" onRetry={() => void errors.refetch()} />
      ) : !errors.data ? (
        <Loading label="Loading errors" className="min-h-32" />
      ) : errors.data.length === 0 ? (
        <p className="py-8 text-center text-sm opacity-60">No failed calls in this period.</p>
      ) : (
        <ul className="flex max-h-72 flex-col divide-y divide-base-200 overflow-y-auto">
          {errors.data.map((group: PlatformRequestLogErrorGroup) => (
            <li
              key={`${group.organizationId}-${group.method}-${group.route}-${group.statusCode}-${group.errorCode}`}
            >
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 px-1 py-2 text-left hover:bg-base-200"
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
                <span className="truncate text-xs opacity-70">
                  {group.organizationName} · {group.errorCode ?? group.errorMessage ?? 'No code'}
                </span>
                <span className="text-xs opacity-50">Last {fmtMoment(group.lastSeenAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const orgColumn = createColumnHelper<OrganizationStats>();
const keyColumn = createColumnHelper<CredentialStats>();

const statsColumns = {
  requests: { header: () => <Right>Calls</Right>, size: 90 },
  errorRate: { header: () => <Right>Errors</Right>, size: 90 },
  latency: { header: () => <Right>Latency</Right>, size: 180 },
};

/** The busiest organizations and keys, with their error rate, to spot an integration in trouble. */
function Busiest({
  summary,
  platform,
  onOrganization,
}: {
  summary: Summary;
  platform: boolean;
  onOrganization: (organizationId: string) => void;
}) {
  const orgColumns = useMemo(
    () => [
      orgColumn.accessor('organizationName', {
        header: 'Organization',
        size: 200,
        cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
      }),
      orgColumn.accessor('requests', {
        ...statsColumns.requests,
        cell: ({ getValue }) => <Right>{fmtNumber(getValue())}</Right>,
      }),
      orgColumn.accessor('errorRate', {
        ...statsColumns.errorRate,
        cell: ({ getValue }) => (
          <Right className={rateTone(getValue())}>{fmtRate(getValue())}</Right>
        ),
      }),
      orgColumn.accessor((row) => row.latencyMs.p95 ?? 0, {
        id: 'latency',
        ...statsColumns.latency,
        cell: ({ row }) => (
          <Right className="text-xs">{fmtPercentiles(row.original.latencyMs)}</Right>
        ),
      }),
    ],
    [],
  );
  const keyColumns = useMemo(
    () => [
      keyColumn.accessor((row) => row.credential.name, {
        id: 'key',
        header: 'API key',
        size: 210,
        cell: ({ row }) => (
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">
              {row.original.credential.name}{' '}
              <code className="text-xs font-normal opacity-60">
                {row.original.credential.keyPrefix}…
              </code>
            </span>
            <span className="truncate text-xs opacity-60">{row.original.organizationName}</span>
          </span>
        ),
      }),
      keyColumn.accessor('requests', {
        ...statsColumns.requests,
        cell: ({ getValue }) => <Right>{fmtNumber(getValue())}</Right>,
      }),
      keyColumn.accessor('errorRate', {
        ...statsColumns.errorRate,
        cell: ({ getValue }) => (
          <Right className={rateTone(getValue())}>{fmtRate(getValue())}</Right>
        ),
      }),
      keyColumn.accessor((row) => row.latencyMs.p95 ?? 0, {
        id: 'latency',
        ...statsColumns.latency,
        cell: ({ row }) => (
          <Right className="text-xs">{fmtPercentiles(row.original.latencyMs)}</Right>
        ),
      }),
    ],
    [],
  );

  return (
    <div className={cn('grid gap-4', platform && '2xl:grid-cols-2')}>
      {platform && (
        <Section
          title="Busiest organizations"
          description={`The 20 with the most calls. Error rates of ${fmtRate(ERROR_RATE_WATCH)} or more are red. Open one to narrow every view to it.`}
        >
          <TableCard
            className="h-full overflow-y-scroll"
            data={summary.byOrganization}
            columns={orgColumns}
            emptyMessage="No calls in this period."
            rowProps={(row) => ({
              className: 'cursor-pointer hover:bg-base-200',
              tabIndex: 0,
              onClick: () => onOrganization(row.organizationId),
              onKeyDown: (event) => {
                if (event.key === 'Enter') onOrganization(row.organizationId);
              },
            })}
          />
        </Section>
      )}
      <Section
        title="Busiest API keys"
        description="The 20 keys with the most calls, by name and prefix only."
      >
        <TableCard
          className="h-full overflow-y-scroll"
          data={summary.byCredential}
          columns={keyColumns}
          emptyMessage="No calls in this period."
        />
      </Section>
    </div>
  );
}

/** The traffic chart, grouped errors and the busiest organizations and keys. */
export function RequestOverview({
  scope,
  onOpen,
  onOrganization,
}: {
  scope: RequestLogScope;
  onOpen: (requestId: string) => void;
  onOrganization: (organizationId: string) => void;
}) {
  const summary = useRequestLogSummary(scope);
  if (summary.error)
    return (
      <ErrorState
        error={summary.error}
        what="the request log"
        onRetry={() => void summary.refetch()}
      />
    );
  if (!summary.data || summary.isPlaceholderData)
    return <Loading label="Loading the request log" />;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 2xl:grid-cols-3">
        <TrafficChart scope={scope} />
        <ErrorGroups scope={scope} onOpen={onOpen} />
      </div>
      <Busiest
        summary={summary.data}
        platform={!scope.organizationId}
        onOrganization={onOrganization}
      />
    </div>
  );
}

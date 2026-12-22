import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { dateFormat, t as translate } from '@octap/shared/i18n';
import { Activity as ActivityIcon, CaretRight } from 'phosphor-react';
import type {
  ConsoleMcpToolCallsMcpToolCallSummaryResponse as McpToolCallSummary,
  McpToolCallEntry,
} from '@octap/internal-sdk';
import {
  Button,
  createColumnHelper,
  DateRangeField,
  Table,
  Select,
} from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { Card, EmptyState, ErrorState, StatCard } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useTeam } from '@/app/team/hooks/useTeam';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber, fmtPercent } from '@/utils/format';
import {
  durationLabel,
  failureRate,
  fillDays,
  NO_ACTIVITY_FILTERS,
  OUTCOME_LABELS,
  outcomeTone,
  rangeTooLong,
  toolLabel,
  type ActivityFilters,
  type McpOutcome,
} from '../domain/activity';
import { useMcpToolCalls, useMcpToolCallSummary } from '../hooks/useMcpControls';
import { Link } from 'react-router';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { historyPath, organizationPath } from '@/app/organization/utils';
import { traceKeyOfAudit } from '@/app/audit/domain/audit';
import { TraceButton } from '@/app/trace/components/TraceButton';

/**
 * Where a change an AI app made leads: its row in the audit history, and its trace when it touched
 * a transaction or a member's voucher. A read or a refused call changed nothing: no links.
 */
function CallLinks({ call }: { call: McpToolCallEntry }) {
  const { slug } = useOrganization();
  const write = call.write;
  if (!write?.targetType || !write.targetId || call.outcome !== 'SUCCESS') return null;
  const traceKey = traceKeyOfAudit({
    action: call.tool,
    target: { type: write.targetType, id: write.targetId },
    requestId: call.requestId,
    changes: null,
  });
  return (
    <span className="flex items-center justify-end">
      <Link
        className="btn btn-ghost btn-xs"
        to={historyPath(slug, write.targetType, write.targetId)}
      >
        {translate('mcp-apps.activity.viewChange')}
      </Link>
      {traceKey && <TraceButton traceKey={traceKey} />}
    </span>
  );
}

const column = createColumnHelper<McpToolCallEntry>();

const useColumns = () => {
  // Rebuilds the columns when the language changes.
  const { t } = useTranslation();
  return useMemo(() => columnsOf(t), [t]);
};

const columnsOf = (t: (key: string) => string) => [
  column.accessor('occurredAt', {
    header: t('mcp-apps.activity.when'),
    size: 160,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtDateTime(getValue())}
      </time>
    ),
  }),
  column.accessor((row) => row.user.label ?? t('mcp-apps.connections.removedUser'), {
    id: 'who',
    header: t('mcp-apps.activity.who'),
    size: 180,
    cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
  }),
  column.accessor('clientName', {
    header: t('mcp-apps.mcpApps.app'),
    size: 170,
    // Chosen by the host: rendered as text.
    cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
  }),
  column.accessor('tool', {
    header: t('mcp-apps.activity.tool'),
    size: 200,
    cell: ({ row, getValue }) => (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-xs" title={getValue()}>
          {toolLabel(getValue())}
        </span>
        {row.original.write && (
          <span className="badge badge-soft badge-primary badge-xs">
            {t('mcp-apps.activity.change')}
          </span>
        )}
      </span>
    ),
  }),
  column.accessor('outcome', {
    header: t('mcp-apps.activity.result'),
    size: 130,
    cell: ({ row, getValue }) => (
      <span
        className={cn('badge badge-soft badge-sm', outcomeTone(getValue() as McpOutcome))}
        title={`HTTP ${row.original.httpStatus}`}
      >
        {OUTCOME_LABELS[getValue() as McpOutcome]}
      </span>
    ),
  }),
  column.accessor('durationMs', {
    header: t('mcp-apps.activity.time'),
    size: 90,
    cell: ({ getValue }) => (
      <span className="text-xs tabular-nums opacity-70">{durationLabel(getValue())}</span>
    ),
  }),
  column.display({
    id: 'links',
    size: 130,
    enableSorting: false,
    cell: ({ row }) => <CallLinks call={row.original} />,
  }),
];

/** A day of Core's (`2026-12-01`, UTC) as "1 Dec". */
const chartDay = (day: string) =>
  dateFormat({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(day));

/** Calls per day as stacked bars: succeeded, refused, failed. */
function DayBars({ summary }: { summary: McpToolCallSummary }) {
  const days = fillDays(summary.days, summary.from, summary.to);
  const top = Math.max(1, ...days.map((day) => day.total));
  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex h-28 items-end gap-px"
        role="img"
        aria-label={translate('mcp-apps.activity.callsPerDay')}
      >
        {days.map((day) => (
          <div
            key={day.day}
            className="flex min-w-0 flex-1 flex-col-reverse overflow-hidden rounded-t-sm"
            style={{ height: `${(day.total / top) * 100}%` }}
            title={translate('mcp-apps.activity.dayTitle', {
              day: chartDay(day.day),
              total: day.total,
              denied: day.denied,
              error: day.error,
            })}
          >
            <div className="bg-primary/70" style={{ flexGrow: day.success }} />
            <div className="bg-warning" style={{ flexGrow: day.denied }} />
            <div className="bg-error" style={{ flexGrow: day.error }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs opacity-60">
        <span>{days[0] && chartDay(days[0].day)}</span>
        <span className="flex gap-3">
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-primary/70" /> {OUTCOME_LABELS.SUCCESS}
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-warning" /> {OUTCOME_LABELS.DENIED}
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-error" /> {OUTCOME_LABELS.ERROR}
          </span>
        </span>
        <span>{days.length > 0 && chartDay(days.at(-1)!.day)}</span>
      </div>
    </div>
  );
}

function Summary({
  filters,
  onTool,
}: {
  filters: ActivityFilters;
  onTool: (tool: string) => void;
}) {
  const now = useNow();
  const tooLong = rangeTooLong(filters, now);
  const summary = useMcpToolCallSummary(filters, !tooLong);
  if (tooLong)
    return (
      <div role="status" className="alert alert-soft text-sm">
        {translate('mcp-apps.activity.tooLong')}
      </div>
    );
  if (summary.error)
    return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;
  if (!summary.data) return <Loader variant="loading2" size="md" block className="min-h-32" />;
  const { totals, tools, users } = summary.data;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={translate('mcp-apps.activity.calls')}
          tone="blue"
          value={fmtNumber(totals.total)}
          hint={
            filters.from || filters.to
              ? translate('mcp-apps.activity.inTheseDates')
              : translate('mcp-apps.activity.last30Days')
          }
        />
        <StatCard
          label={translate('mcp-apps.activity.failureRate')}
          tone="red"
          value={fmtPercent(failureRate(totals))}
          hint={translate('mcp-apps.activity.refusedOrFailed', {
            count: fmtNumber(totals.denied + totals.error),
          })}
        />
        <StatCard
          label={translate('mcp-apps.mcpApps.tabTeam')}
          tone="violet"
          value={fmtNumber(users.length)}
          hint={
            users[0]?.label
              ? translate('mcp-apps.activity.most', { name: users[0].label })
              : undefined
          }
        />
        <StatCard
          label={translate('mcp-apps.activity.toolsUsed')}
          tone="teal"
          value={fmtNumber(tools.length)}
          hint={
            tools[0]
              ? translate('mcp-apps.activity.most', { name: toolLabel(tools[0].tool) })
              : undefined
          }
        />
      </div>
      {totals.total > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <DayBars summary={summary.data} />
          </Card>
          <Card bodyClassName="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">
              {translate('mcp-apps.activity.mostUsedTools')}
            </h3>
            {/* Each row filters the calls below to that tool: a padded row with a chevron that
                tints on hover, so it reads as something to click. */}
            <ul className="-mx-2 flex flex-col text-sm">
              {tools.slice(0, 6).map((row) => (
                <li key={row.tool}>
                  <button
                    type="button"
                    className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-field px-2 py-1.5 text-left transition-colors hover:bg-primary/5 focus-visible:bg-primary/5 focus-visible:outline-none"
                    title={translate('mcp-apps.activity.showCallsOfTool', {
                      tool: toolLabel(row.tool),
                    })}
                    onClick={() => onTool(row.tool)}
                  >
                    <span className="truncate text-xs group-hover:text-primary">
                      {toolLabel(row.tool)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 tabular-nums">
                      {fmtNumber(row.total)}
                      {row.denied + row.error > 0 && (
                        <span className="ml-1 text-xs text-error">
                          (
                          {translate('mcp-apps.activity.refusedOrFailed', {
                            count: fmtNumber(row.denied + row.error),
                          })}
                          )
                        </span>
                      )}
                      <CaretRight
                        size={12}
                        className="opacity-40 transition-[opacity,translate] group-hover:translate-x-0.5 group-hover:opacity-100"
                        aria-hidden
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}

function Filters({
  value,
  onChange,
}: {
  value: ActivityFilters;
  onChange: (next: ActivityFilters) => void;
}) {
  const { t } = useTranslation();
  const { staff } = useTeam();
  // The tools Core already counted for these dates (the same query as the summary above), so the
  // filter offers only names that match: Core matches a tool name exactly.
  const now = useNow();
  const summary = useMcpToolCallSummary(value, !rangeTooLong(value, now));
  const tools = useMemo(() => {
    const names = (summary.data?.tools ?? []).map((row) => row.tool);
    return value.tool && !names.includes(value.tool) ? [value.tool, ...names] : names;
  }, [summary.data, value.tool]);
  // Core's days are UTC: nothing after today has calls, and a later From is refused.
  const today = new Date(now).toISOString().slice(0, 10);
  const people = useMemo(
    () => [
      { value: '', label: t('mcp-apps.activity.anyone') },
      ...(staff.data ?? []).map((person) => ({
        value: person.id,
        label: person.fullName || person.email,
      })),
    ],
    [t, staff.data],
  );
  return (
    <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-5">
      <DateRangeField
        label={t('mcp-apps.activity.dates')}
        size="sm"
        clearable
        className="col-span-2"
        value={{ from: value.from, to: value.to }}
        max={today}
        onValueChange={(range) => onChange({ ...value, ...range })}
      />
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        {t('mcp-apps.activity.who')}
        <Select
          size="sm"
          className="w-full font-normal"
          label={t('mcp-apps.activity.who')}
          filterDefault=""
          value={value.userId}
          options={people}
          onValueChange={(userId) => onChange({ ...value, userId })}
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        {t('mcp-apps.activity.tool')}
        <Select
          size="sm"
          className="w-full font-normal"
          label={t('mcp-apps.activity.tool')}
          filterDefault=""
          value={value.tool}
          onValueChange={(tool) => onChange({ ...value, tool })}
          options={[
            { value: '', label: t('mcp-apps.activity.anyTool') },
            ...tools.map((tool) => ({ value: tool, label: toolLabel(tool) })),
          ]}
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        {t('mcp-apps.activity.result')}
        <Select
          size="sm"
          className="w-full font-normal"
          label={t('mcp-apps.activity.result')}
          filterDefault=""
          value={value.outcome}
          onValueChange={(outcome) => onChange({ ...value, outcome })}
          options={[
            { value: '' as ActivityFilters['outcome'], label: t('mcp-apps.activity.anyResult') },
            ...(Object.keys(OUTCOME_LABELS) as McpOutcome[]).map((outcome) => ({
              value: outcome as ActivityFilters['outcome'],
              label: OUTCOME_LABELS[outcome],
            })),
          ]}
        />
      </label>
    </div>
  );
}

const TOOL_NAME = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * Activity: every MCP tool call in the organization, who made it, from which app, and how
 * it ended, with a summary above. Core keeps no arguments or results; a change is in the audit log.
 */
export function Activity({
  filters,
  onChange,
}: {
  filters: ActivityFilters;
  onChange: (next: ActivityFilters) => void;
}) {
  const { slug } = useOrganization();
  // Core refuses a malformed tool name: ask only once it could be one.
  const query = filters.tool && !TOOL_NAME.test(filters.tool) ? { ...filters, tool: '' } : filters;
  const calls = useMcpToolCalls(query, true);
  const columns = useColumns();
  const rows = calls.data?.pages.flatMap((page) => page.items);
  const filtered = Object.values(filters).some(Boolean);
  return (
    <div className="animate-reveal flex flex-col gap-4">
      <p className="text-sm opacity-70">
        {translate('mcp-apps.activity.everyRequestAiAppsMade')}{' '}
        <Link className="link" to={organizationPath(slug, 'audit')}>
          {translate('mcp-apps.activity.changesTheyMadeAreAlsoIn')}
        </Link>
      </p>
      <Summary filters={filters} onTool={(tool) => onChange({ ...filters, tool })} />
      <Filters value={filters} onChange={onChange} />
      {filtered && (
        <Button
          className="btn-ghost btn-xs self-start"
          onClick={() => onChange(NO_ACTIVITY_FILTERS)}
        >
          {translate('mcp-apps.activity.clearFilters')}
        </Button>
      )}
      {calls.error ? (
        <ErrorState error={calls.error} onRetry={() => void calls.refetch()} />
      ) : !rows ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !rows.length ? (
        <Card>
          <EmptyState
            icon={ActivityIcon}
            title={
              filtered
                ? translate('mcp-apps.activity.noMatch')
                : translate('mcp-apps.activity.noCalls')
            }
            description={
              filtered
                ? translate('mcp-apps.activity.noMatchHint')
                : translate('mcp-apps.activity.noCallsHint')
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table
            data={rows}
            columns={columns}
            emptyMessage={translate('mcp-apps.activity.noCalls2')}
          />
          {calls.hasNextPage && (
            <Button
              className="btn-sm self-center"
              loading={calls.isFetchingNextPage}
              onClick={() => void calls.fetchNextPage()}
            >
              {translate('mcp-apps.activity.showOlder')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

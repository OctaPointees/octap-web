import { useMemo } from 'react';
import { Activity as ActivityIcon } from 'phosphor-react';
import type {
  ConsoleMcpToolCallsMcpToolCallSummaryResponse as McpToolCallSummary,
  McpToolCallEntry,
} from '@octap/internal-sdk';
import { Button, createColumnHelper, DateField, Table } from '@octap/shared/components';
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

const column = createColumnHelper<McpToolCallEntry>();

const columns = [
  column.accessor('occurredAt', {
    header: 'When',
    size: 160,
    cell: ({ getValue }) => (
      <time dateTime={getValue()} className="whitespace-nowrap tabular-nums">
        {fmtDateTime(getValue())}
      </time>
    ),
  }),
  column.accessor((row) => row.user.label ?? 'A removed user', {
    id: 'who',
    header: 'Who',
    size: 180,
    cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
  }),
  column.accessor('clientName', {
    header: 'App',
    size: 170,
    // Chosen by the host: rendered as text.
    cell: ({ getValue }) => <span className="truncate">{getValue()}</span>,
  }),
  column.accessor('tool', {
    header: 'Tool',
    size: 200,
    cell: ({ row, getValue }) => (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-mono text-xs">{getValue()}</span>
        {row.original.write && (
          <span className="badge badge-soft badge-primary badge-xs">change</span>
        )}
      </span>
    ),
  }),
  column.accessor('outcome', {
    header: 'Result',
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
    header: 'Time',
    size: 90,
    cell: ({ getValue }) => (
      <span className="text-xs tabular-nums opacity-70">{durationLabel(getValue())}</span>
    ),
  }),
];

/** Calls per day as stacked bars: succeeded, refused, failed. */
function DayBars({ summary }: { summary: McpToolCallSummary }) {
  const days = fillDays(summary.days, summary.from, summary.to);
  const top = Math.max(1, ...days.map((day) => day.total));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-28 items-end gap-px" role="img" aria-label="MCP calls per day">
        {days.map((day) => (
          <div
            key={day.day}
            className="flex min-w-0 flex-1 flex-col-reverse overflow-hidden rounded-t-sm"
            style={{ height: `${(day.total / top) * 100}%` }}
            title={`${day.day}: ${day.total} calls, ${day.denied} refused, ${day.error} failed`}
          >
            <div className="bg-primary/70" style={{ flexGrow: day.success }} />
            <div className="bg-warning" style={{ flexGrow: day.denied }} />
            <div className="bg-error" style={{ flexGrow: day.error }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs opacity-60">
        <span>{days[0]?.day}</span>
        <span className="flex gap-3">
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-primary/70" /> Succeeded
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-warning" /> Refused
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-error" /> Failed
          </span>
        </span>
        <span>{days.at(-1)?.day}</span>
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
        The summary covers at most 92 days. Narrow the dates to see it; the calls below still show.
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
          label="Calls"
          value={fmtNumber(totals.total)}
          hint={filters.from || filters.to ? 'in these dates' : 'last 30 days'}
        />
        <StatCard
          label="Failure rate"
          value={fmtPercent(failureRate(totals))}
          hint={`${fmtNumber(totals.denied + totals.error)} refused or failed`}
        />
        <StatCard
          label="People"
          value={fmtNumber(users.length)}
          hint={users[0]?.label ? `most: ${users[0].label}` : undefined}
        />
        <StatCard
          label="Tools used"
          value={fmtNumber(tools.length)}
          hint={tools[0] ? `most: ${toolLabel(tools[0].tool)}` : undefined}
        />
      </div>
      {totals.total > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <DayBars summary={summary.data} />
          </Card>
          <Card className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Most used tools</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {tools.slice(0, 6).map((row) => (
                <li key={row.tool}>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-1 hover:bg-base-200"
                    onClick={() => onTool(row.tool)}
                  >
                    <span className="truncate font-mono text-xs">{row.tool}</span>
                    <span className="tabular-nums">
                      {fmtNumber(row.total)}
                      {row.denied + row.error > 0 && (
                        <span className="ml-1 text-xs text-error">
                          ({fmtNumber(row.denied + row.error)} failed)
                        </span>
                      )}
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
  const { staff } = useTeam();
  const people = useMemo(
    () => [
      { value: '', label: 'Anyone' },
      ...(staff.data ?? []).map((person) => ({
        value: person.id,
        label: person.fullName || person.email,
      })),
    ],
    [staff.data],
  );
  return (
    <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-5">
      <DateField
        label="From"
        size="sm"
        clearable
        value={value.from}
        max={value.to || undefined}
        onValueChange={(from) => onChange({ ...value, from })}
      />
      <DateField
        label="To"
        size="sm"
        clearable
        value={value.to}
        min={value.from || undefined}
        onValueChange={(to) => onChange({ ...value, to })}
      />
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        Who
        <select
          className="select select-sm w-full font-normal"
          value={value.userId}
          onChange={(event) => onChange({ ...value, userId: event.target.value })}
        >
          {people.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        Tool
        <input
          className="input input-sm w-full font-mono font-normal"
          placeholder="e.g. get_member"
          value={value.tool}
          onChange={(event) =>
            onChange({ ...value, tool: event.target.value.trim().toLowerCase() })
          }
        />
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium opacity-80">
        Result
        <select
          className="select select-sm w-full font-normal"
          value={value.outcome}
          onChange={(event) =>
            onChange({ ...value, outcome: event.target.value as ActivityFilters['outcome'] })
          }
        >
          <option value="">Any result</option>
          {(Object.keys(OUTCOME_LABELS) as McpOutcome[]).map((outcome) => (
            <option key={outcome} value={outcome}>
              {OUTCOME_LABELS[outcome]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const TOOL_NAME = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * Activity (OCT-438): every MCP tool call in the organization, who made it, from which app, and how
 * it ended, with a summary above. Core keeps no arguments or results; a change is in the audit log.
 */
export function Activity({
  filters,
  onChange,
}: {
  filters: ActivityFilters;
  onChange: (next: ActivityFilters) => void;
}) {
  // Core refuses a malformed tool name: ask only once it could be one.
  const query = filters.tool && !TOOL_NAME.test(filters.tool) ? { ...filters, tool: '' } : filters;
  const calls = useMcpToolCalls(query, true);
  const rows = calls.data?.pages.flatMap((page) => page.items);
  const filtered = Object.values(filters).some(Boolean);
  return (
    <div className="animate-reveal flex flex-col gap-4">
      <Summary filters={filters} onTool={(tool) => onChange({ ...filters, tool })} />
      <Filters value={filters} onChange={onChange} />
      {filtered && (
        <Button
          className="btn-ghost btn-xs self-start"
          onClick={() => onChange(NO_ACTIVITY_FILTERS)}
        >
          Clear filters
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
            title={filtered ? 'No calls match' : 'No calls yet'}
            description={
              filtered
                ? 'Nothing matches these filters. Widen the dates or clear a filter.'
                : 'Calls show here as your team uses OctaP from an AI app.'
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table data={rows} columns={columns} emptyMessage="No calls." />
          {calls.hasNextPage && (
            <Button
              className="btn-sm self-center"
              loading={calls.isFetchingNextPage}
              onClick={() => void calls.fetchNextPage()}
            >
              Show older calls
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

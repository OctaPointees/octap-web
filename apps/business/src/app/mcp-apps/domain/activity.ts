import { t } from '@octap/shared/i18n';
/**
 * The MCP activity of an organization (OCT-438): Core's tool-call trail (OCT-296) and its summary
 * (OCT-437), for the Owner. Plain functions, so `node --test` can check them.
 */

export type McpOutcome = 'SUCCESS' | 'DENIED' | 'ERROR';

export interface McpCounts {
  total: number;
  success: number;
  denied: number;
  error: number;
}

/** The filters of the Activity tab, as the URL keeps them. Dates are `YYYY-MM-DD`, UTC days. */
export interface ActivityFilters {
  userId: string;
  tool: string;
  outcome: '' | McpOutcome;
  from: string;
  to: string;
}

export const NO_ACTIVITY_FILTERS: ActivityFilters = {
  userId: '',
  tool: '',
  outcome: '',
  from: '',
  to: '',
};
export const ACTIVITY_PARAMS = Object.keys(NO_ACTIVITY_FILTERS) as Array<keyof ActivityFilters>;

const DAY_MS = 86_400_000;
const day = (value: string, plus = 0) =>
  new Date(Date.parse(`${value}T00:00:00Z`) + plus).toISOString();

/** The query Core's `mcp-tool-calls` takes: whole UTC days, `to` included. */
export function activityParams(filters: ActivityFilters) {
  return {
    ...(filters.from ? { from: day(filters.from) } : {}),
    ...(filters.to ? { to: day(filters.to, DAY_MS) } : {}),
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.tool ? { tool: filters.tool } : {}),
    ...(filters.outcome ? { outcome: filters.outcome } : {}),
  };
}

/** The summary's range: the filters' days, or the last 30 days. Core takes at most 92. */
export function summaryParams(filters: Pick<ActivityFilters, 'from' | 'to'>) {
  return {
    ...(filters.from ? { from: day(filters.from) } : {}),
    ...(filters.to ? { to: day(filters.to, DAY_MS) } : {}),
  };
}

/** Core refuses a summary over 92 days: say so before asking. */
export function rangeTooLong(filters: Pick<ActivityFilters, 'from' | 'to'>, now: number) {
  const from = filters.from ? Date.parse(day(filters.from)) : undefined;
  const to = filters.to ? Date.parse(day(filters.to, DAY_MS)) : now;
  return from !== undefined && to - from > 92 * DAY_MS;
}

export const OUTCOME_LABELS: Record<McpOutcome, string> = {
  get SUCCESS() {
    return t('mcp-apps.activity.succeeded');
  },
  get DENIED() {
    return t('mcp-apps.activity.refused');
  },
  get ERROR() {
    return t('mcp-apps.activity.failed');
  },
};

/** The badge of an outcome: refused and failed calls stand out. */
export const outcomeTone = (outcome: McpOutcome) =>
  outcome === 'SUCCESS' ? 'badge-ghost' : outcome === 'DENIED' ? 'badge-warning' : 'badge-error';

/** Refused and failed calls over all calls; 0 with no calls. */
export const failureRate = (counts: McpCounts) =>
  counts.total ? (counts.denied + counts.error) / counts.total : 0;

/**
 * The days of a range, oldest first, each with its counts: Core lists only days with calls, a chart
 * needs the empty ones too. `from` and `to` are Core's ISO bounds, `to` excluded.
 */
export function fillDays<T extends McpCounts & { day: string }>(
  days: T[],
  from: string,
  to: string,
) {
  const byDay = new Map(days.map((row) => [row.day, row]));
  const filled: Array<McpCounts & { day: string }> = [];
  const end = Date.parse(to);
  for (let at = Date.parse(`${from.slice(0, 10)}T00:00:00Z`); at < end; at += DAY_MS) {
    const key = new Date(at).toISOString().slice(0, 10);
    filled.push(byDay.get(key) ?? { day: key, total: 0, success: 0, denied: 0, error: 0 });
  }
  return filled;
}

/** A tool's name for people: `get_member` reads "get member". */
export const toolLabel = (tool: string) => tool.replace(/_/g, ' ');

/** Core's time on a call, in words. */
export const durationLabel = (ms: number) =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;

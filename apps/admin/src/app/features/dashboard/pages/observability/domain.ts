/**
 * Platform observability for the System Admin (OCT-345, on Core's OCT-352): business analytics,
 * an organization's audit log and the request log. Periods, labels and pure rules; Core counts,
 * these explain. No React here.
 */
import type {
  AuditActorRef,
  AuditActorType,
  ProgramCirculation,
  ProgramEngagement,
  VoucherPerformance,
} from '@octap/internal-sdk';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/* ------------------------------------------------------------------ Periods */

/** A window as Core takes it: `from` included, `to` excluded, both ISO timestamps. */
export interface Period {
  from: string;
  to: string;
}

export interface PeriodPreset {
  value: string;
  label: string;
  ms: number;
}

/** Analytics: Core's default is 30 days, its limit 366. */
export const ANALYTICS_PERIODS = {
  presets: [
    { value: '7d', label: '7 days', ms: 7 * DAY_MS },
    { value: '30d', label: '30 days', ms: 30 * DAY_MS },
    { value: '90d', label: '90 days', ms: 90 * DAY_MS },
    { value: '365d', label: '1 year', ms: 365 * DAY_MS },
  ],
  initial: '30d',
  maxDays: 366,
} as const satisfies { presets: PeriodPreset[]; initial: string; maxDays: number };

/** Request logs: kept 30 days; Core's default is the last 24 hours. */
export const REQUEST_LOG_PERIODS = {
  presets: [
    { value: '1h', label: '1 hour', ms: HOUR_MS },
    { value: '24h', label: '24 hours', ms: 24 * HOUR_MS },
    { value: '7d', label: '7 days', ms: 7 * DAY_MS },
    { value: '30d', label: '30 days', ms: 30 * DAY_MS },
  ],
  initial: '24h',
  maxDays: 30,
} as const satisfies { presets: PeriodPreset[]; initial: string; maxDays: number };

/** Audit log: kept for good, so the presets reach further; `null` reads it all. */
export const AUDIT_PERIODS = {
  presets: [
    { value: '24h', label: '24 hours', ms: 24 * HOUR_MS },
    { value: '7d', label: '7 days', ms: 7 * DAY_MS },
    { value: '30d', label: '30 days', ms: 30 * DAY_MS },
    { value: '90d', label: '90 days', ms: 90 * DAY_MS },
  ],
  initial: '30d',
  maxDays: 3660,
} as const satisfies { presets: PeriodPreset[]; initial: string; maxDays: number };

/** The last `ms` up to `now`. */
export function lastPeriod(ms: number, now = Date.now()): Period {
  return { from: new Date(now - ms).toISOString(), to: new Date(now).toISOString() };
}

/** The chosen period: one of the presets (by its value), or `custom` for two dates. */
export interface PeriodChoice {
  preset: string;
  period: Period;
}

/** A page's starting period: its initial preset, up to now. */
export function initialPeriod(presets: readonly PeriodPreset[], initial: string): PeriodChoice {
  const preset = presets.find((p) => p.value === initial) ?? presets[0];
  return { preset: preset.value, period: lastPeriod(preset.ms) };
}

/**
 * A period from two calendar dates (`YYYY-MM-DD`, as a date input gives them), both included:
 * midnight UTC on the first to midnight UTC after the last, as Core counts days. Says why when the
 * dates can't make a window Core accepts.
 */
export function customPeriod(
  first: string,
  last: string,
  maxDays: number,
): { period: Period; error: null } | { period: null; error: string } {
  const from = Date.parse(`${first}T00:00:00Z`);
  const to = Date.parse(`${last}T00:00:00Z`) + DAY_MS;
  if (Number.isNaN(from) || Number.isNaN(to)) return { period: null, error: 'Pick both dates.' };
  if (to <= from)
    return { period: null, error: 'The start date must be on or before the end date.' };
  if (to - from > maxDays * DAY_MS) return { period: null, error: `Pick at most ${maxDays} days.` };
  return {
    period: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
    error: null,
  };
}

/** `YYYY-MM-DD` in UTC, as a date input takes it. */
export const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/* --------------------------------------------------------------- Formatting */

export const fmtNumber = (n: number) => n.toLocaleString('en-US');

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const fullDayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const momentFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

/** "15 Nov", in UTC: Core's days run midnight to midnight UTC. */
export const fmtDay = (iso: string) => dayFormat.format(Date.parse(iso));
/** "15 Nov 2026", in UTC. */
export const fmtFullDay = (iso: string) => fullDayFormat.format(Date.parse(iso));
/** "15 Nov, 14:02:09", in the reader's time zone. */
export const fmtMoment = (iso: string) => momentFormat.format(Date.parse(iso));

/** A bucket's axis label: the hour for short windows, the day for long ones. */
export const fmtBucket = (iso: string, interval: string) =>
  interval === '1d' ? dayFormat.format(Date.parse(iso)) : timeFormat.format(Date.parse(iso));

/** A period in words, `to` being exclusive: "1 Nov 2026 to 30 Nov 2026". */
export const fmtPeriod = ({ from, to }: Period) =>
  `${fmtFullDay(from)} to ${fmtFullDay(new Date(Date.parse(to) - 1).toISOString())}`;

/** "12%", or a dash when there is nothing to compare with. */
export const fmtShare = (value: number | null) => (value === null ? '—' : `${value}%`);
/** A share as a whole percent, or null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/* ---------------------------------------------------------------- Analytics */

export interface ProgramFigures {
  circulation: ProgramCirculation;
  engagement: ProgramEngagement;
  vouchers: VoucherPerformance;
}

/** No points moved, no member was active and no voucher was claimed. */
export function hasActivity({ circulation, engagement, vouchers }: ProgramFigures): boolean {
  return (
    circulation.earned + circulation.redeemed + circulation.reversed > 0 ||
    engagement.activeMembers > 0 ||
    vouchers.claimed + vouchers.redeemed + vouchers.expiredUnused > 0
  );
}

export const FIGURE_SORTS = [
  { value: 'earned', label: 'Most points earned' },
  { value: 'redeemed', label: 'Most points redeemed' },
  { value: 'activeMembers', label: 'Most active members' },
  { value: 'enrolledMembers', label: 'Most enrolled members' },
  { value: 'name', label: 'Name, A to Z' },
] as const;

export type FigureSort = (typeof FIGURE_SORTS)[number]['value'];

export const ORGANIZATION_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  PENDING_APPROVAL: 'Pending',
  SUSPENDED: 'Suspended',
  ARCHIVED: 'Archived',
};

export const ORGANIZATION_STATUS_TONES: Record<string, string> = {
  ACTIVE: 'badge-success',
  PENDING_APPROVAL: 'badge-warning',
  SUSPENDED: 'badge-error',
  ARCHIVED: 'badge-ghost',
};

/* ---------------------------------------------------------------- Audit log */

export const ACTOR_TYPE_LABELS: Record<AuditActorType, string> = {
  USER: 'User',
  CREDENTIAL: 'API key',
  SYSTEM: 'System',
};

/** Who acted, in words: the user's name or email, the key's name, or the platform itself. */
export function actorLabel(actor: AuditActorRef): string {
  if (actor.type === 'SYSTEM') return 'OctaP (system)';
  if (actor.label) return actor.label;
  const id = actor.id ? ` ${actor.id.slice(0, 8)}` : '';
  return actor.type === 'CREDENTIAL' ? `API key${id}` : `Removed user${id}`;
}

/**
 * Action filters a System Admin reaches for. Core takes an exact action or a prefix ending in `.`.
 * The audit log has more actions than these; the free-text filter reaches the rest.
 */
export const ACTION_FILTERS = [
  { value: '', label: 'Every action' },
  { value: 'change_request.', label: 'Change requests' },
  { value: 'program.', label: 'Program' },
  { value: 'budget.', label: 'Budget' },
  { value: 'credits.', label: 'Points' },
  { value: 'voucher.', label: 'Vouchers' },
  { value: 'member.', label: 'Members' },
  { value: 'staff.', label: 'Team' },
  { value: 'invitation.', label: 'Invitations' },
  { value: 'api_key.', label: 'API keys' },
  { value: 'webhook_', label: 'Webhooks' },
  { value: 'organization.', label: 'Organization' },
  { value: 'platform.', label: 'OctaP reads' },
] as const;

/**
 * An action filter as Core takes it: exact, or a prefix ending in `.`. A bare word such as
 * `voucher` becomes the prefix `voucher.`; `webhook_` reaches both webhook families.
 */
export function actionParam(value: string): string | undefined {
  const action = value.trim();
  if (!action) return undefined;
  if (action.endsWith('_')) return action;
  return action.includes('.') ? action : `${action}.`;
}

/** The platform's own actions: decisions on the organization, and OctaP reading its logs. */
export const isPlatformAction = (action: string) =>
  action.startsWith('change_request.') || action.startsWith('platform.');

/** The action's family, which picks its badge tone. */
export function actionTone(action: string): string {
  if (action.endsWith('.failed') || action.endsWith('.rejected') || action.includes('revoked'))
    return 'badge-error';
  if (action.startsWith('platform.')) return 'badge-info';
  if (action.startsWith('change_request.')) return 'badge-secondary';
  return 'badge-ghost';
}

/** The target as "type id", shortening long ids. */
export function targetLabel(target: { type: string; id: string | null }): string {
  if (!target.id) return target.type;
  const id = target.id.length > 16 ? `${target.id.slice(0, 8)}…` : target.id;
  return `${target.type} ${id}`;
}

/** One line per change: the field, and its value as short text. */
export function changeLines(changes: Record<string, unknown> | null): [string, string][] {
  if (!changes) return [];
  return Object.entries(changes).map(([key, value]) => [key, changeValue(value)]);
}

function changeValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'from' in value &&
    'to' in value &&
    Object.keys(value).length === 2
  ) {
    return `${changeValue(value.from)} → ${changeValue(value.to)}`;
  }
  return JSON.stringify(value);
}

/* ----------------------------------------------- Request log and errors */

// Shared with the console's request log.
export {
  CATEGORY_LABELS,
  ERROR_RATE_WATCH,
  fmtLatency,
  fmtPercentiles,
  fmtRate,
  isForbidden,
  isNotFound,
  METHODS,
  NO_REQUEST_FILTERS,
  STATUS_FILTERS,
  statusTone,
  type RequestLogFilters,
} from '@octap/shared/request-log';

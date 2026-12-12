/**
 * Platform observability for the System Admin (OCT-345, on Core's OCT-352): business analytics,
 * an organization's audit log and the request log. Periods, labels and pure rules; Core counts,
 * these explain. No React here.
 */
import type {
  ProgramCirculation,
  ProgramEngagement,
  VoucherPerformance,
} from '@octap/internal-sdk';
import { dateFormat, fmt, t } from '@octap/shared/i18n';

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
    {
      value: '7d',
      get label() {
        return t('observability.domain.days7');
      },
      ms: 7 * DAY_MS,
    },
    {
      value: '30d',
      get label() {
        return t('observability.domain.days30');
      },
      ms: 30 * DAY_MS,
    },
    {
      value: '90d',
      get label() {
        return t('observability.domain.days90');
      },
      ms: 90 * DAY_MS,
    },
    {
      value: '365d',
      get label() {
        return t('observability.domain.year1');
      },
      ms: 365 * DAY_MS,
    },
  ],
  initial: '30d',
  maxDays: 366,
} as const satisfies { presets: PeriodPreset[]; initial: string; maxDays: number };

/** Request logs: kept 30 days; Core's default is the last 24 hours. */
export const REQUEST_LOG_PERIODS = {
  presets: [
    {
      value: '1h',
      get label() {
        return t('observability.domain.hour1');
      },
      ms: HOUR_MS,
    },
    {
      value: '24h',
      get label() {
        return t('observability.domain.hours24');
      },
      ms: 24 * HOUR_MS,
    },
    {
      value: '7d',
      get label() {
        return t('observability.domain.days7');
      },
      ms: 7 * DAY_MS,
    },
    {
      value: '30d',
      get label() {
        return t('observability.domain.days30');
      },
      ms: 30 * DAY_MS,
    },
  ],
  initial: '24h',
  maxDays: 30,
} as const satisfies { presets: PeriodPreset[]; initial: string; maxDays: number };

/** Audit log: kept for good, so the presets reach further; `null` reads it all. */
export const AUDIT_PERIODS = {
  presets: [
    {
      value: '24h',
      get label() {
        return t('observability.domain.hours24');
      },
      ms: 24 * HOUR_MS,
    },
    {
      value: '7d',
      get label() {
        return t('observability.domain.days7');
      },
      ms: 7 * DAY_MS,
    },
    {
      value: '30d',
      get label() {
        return t('observability.domain.days30');
      },
      ms: 30 * DAY_MS,
    },
    {
      value: '90d',
      get label() {
        return t('observability.domain.days90');
      },
      ms: 90 * DAY_MS,
    },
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
  if (Number.isNaN(from) || Number.isNaN(to))
    return { period: null, error: t('observability.domain.pickBothDates') };
  if (to <= from) return { period: null, error: t('observability.domain.theStartDateMustBeOn') };
  if (to - from > maxDays * DAY_MS)
    return {
      period: null,
      error: t('observability.domain.pickAtMostMaxdaysDays', {
        maxDays: maxDays,
      }),
    };
  return {
    period: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
    error: null,
  };
}

/** `YYYY-MM-DD` in UTC, as a date input takes it. */
export const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/* --------------------------------------------------------------- Formatting */

export const fmtNumber = (n: number) => fmt.number(n);

const dayFormat = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const fullDayFormat = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const momentFormat = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
const timeFormat = () => dateFormat({ hour: '2-digit', minute: '2-digit' });

/** "15 Nov", in UTC: Core's days run midnight to midnight UTC. */
export const fmtDay = (iso: string) => dayFormat().format(Date.parse(iso));
/** "15 Nov 2026", in UTC. */
export const fmtFullDay = (iso: string) => fullDayFormat().format(Date.parse(iso));
/** "15 Nov, 14:02:09", in the reader's time zone. */
export const fmtMoment = (iso: string) => momentFormat().format(Date.parse(iso));

/** A bucket's axis label: the hour for short windows, the day for long ones. */
export const fmtBucket = (iso: string, interval: string) =>
  interval === '1d' ? dayFormat().format(Date.parse(iso)) : timeFormat().format(Date.parse(iso));

/** A period in words, `to` being exclusive: "1 Nov 2026 to 30 Nov 2026". */
export const fmtPeriod = ({ from, to }: Period) =>
  t('observability.domain.periodRange', {
    from: fmtFullDay(from),
    to: fmtFullDay(new Date(Date.parse(to) - 1).toISOString()),
  });

/** The period as a filter chip, such as "Last 7 days" or "1 Nov 2026 to 30 Nov 2026". */
export function periodLabel(choice: PeriodChoice, presets: readonly PeriodPreset[]) {
  const preset = presets.find((option) => option.value === choice.preset);
  return preset
    ? t('observability.domain.lastValue', {
        value: preset.label.replace(/^1 /, ''),
      })
    : fmtPeriod(choice.period);
}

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
  {
    value: 'earned',
    get label() {
      return t('observability.domain.mostPointsEarned');
    },
  },
  {
    value: 'redeemed',
    get label() {
      return t('observability.domain.mostPointsRedeemed');
    },
  },
  {
    value: 'activeMembers',
    get label() {
      return t('observability.domain.mostActiveMembers');
    },
  },
  {
    value: 'enrolledMembers',
    get label() {
      return t('observability.domain.mostEnrolledMembers');
    },
  },
  {
    value: 'name',
    get label() {
      return t('observability.domain.nameAToZ');
    },
  },
] as const;

export type FigureSort = (typeof FIGURE_SORTS)[number]['value'];

export const ORGANIZATION_STATUS_LABELS: Record<string, string> = {
  get ACTIVE() {
    return t('observability.domain.active');
  },
  get PENDING_APPROVAL() {
    return t('observability.domain.pending');
  },
  get SUSPENDED() {
    return t('observability.domain.suspended');
  },
  get ARCHIVED() {
    return t('observability.domain.archived');
  },
};

export const ORGANIZATION_STATUS_TONES: Record<string, string> = {
  ACTIVE: 'badge-success',
  PENDING_APPROVAL: 'badge-warning',
  SUSPENDED: 'badge-error',
  ARCHIVED: 'badge-ghost',
};

/* ---------------------------------------------------------------- Audit log */

// Shared with the console's action history.
export {
  ACTION_FILTERS,
  ACTOR_TYPE_LABELS,
  actionParam,
  actionTone,
  actorLabel,
  changeLines,
  isPlatformAction,
  targetLabel,
} from '@octap/shared/audit-log';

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

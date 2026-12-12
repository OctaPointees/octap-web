import type { ConsoleAnalyticsSummaryResponse } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/**
 * Program insights (OCT-351): the period the figures cover, the figures derived from Core's
 * analytics summary, and what is worth a second look. Plain functions with no React, so
 * `node --test` can check them.
 */

export type ProgramSummary = ConsoleAnalyticsSummaryResponse;

const DAY_MS = 86_400_000;
/** Core refuses a longer window. */
export const MAX_DAYS = 366;

export const PERIOD_PRESETS = [
  {
    value: '7d',
    get label() {
      return t('insights.insights.presetDays7');
    },
    days: 7,
  },
  {
    value: '30d',
    get label() {
      return t('insights.insights.presetDays30');
    },
    days: 30,
  },
  {
    value: '90d',
    get label() {
      return t('insights.insights.presetDays90');
    },
    days: 90,
  },
  {
    value: '365d',
    get label() {
      return t('insights.insights.presetYear1');
    },
    days: 365,
  },
] as const;

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]['value'];
export const DEFAULT_PRESET: PeriodPreset = '30d';

/** A window as Core takes it: `from` included, `to` excluded, both ISO timestamps. */
export interface Period {
  from: string;
  to: string;
}

/** The last `days` days up to `now`. */
export function presetPeriod(preset: PeriodPreset, now = Date.now()): Period {
  const { days } = PERIOD_PRESETS.find((option) => option.value === preset)!;
  return { from: new Date(now - days * DAY_MS).toISOString(), to: new Date(now).toISOString() };
}

/**
 * A period from two calendar dates (`YYYY-MM-DD`, as a date input gives them), both included:
 * midnight UTC on the first to midnight UTC after the last, as Core counts days. Says why when the
 * dates can't make a window Core accepts.
 */
export function customPeriod(
  first: string,
  last: string,
): { period: Period; error: null } | { period: null; error: string } {
  const from = Date.parse(`${first}T00:00:00Z`);
  const to = Date.parse(`${last}T00:00:00Z`) + DAY_MS;
  if (Number.isNaN(from) || Number.isNaN(to))
    return { period: null, error: t('insights.insights.pickBothDates') };
  if (to <= from) return { period: null, error: t('insights.insights.theStartDateMustBeOn') };
  if (to - from > MAX_DAYS * DAY_MS)
    return {
      period: null,
      error: t('insights.insights.pickAtMostMaxDaysDays', {
        MAX_DAYS: MAX_DAYS,
      }),
    };
  return {
    period: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
    error: null,
  };
}

/** The presets Insights and Transactions both offer, as "the last N days up to now". */
const SHARED_PRESETS = ['7d', '30d', '90d'] as const;
type SharedPreset = (typeof SHARED_PRESETS)[number];
const isShared = (preset: string): preset is SharedPreset =>
  (SHARED_PRESETS as readonly string[]).includes(preset);

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * The Transactions filter for the period Insights shows: the same preset when Transactions has
 * it, else the UTC days the period covers, both included, as `from`/`to`.
 */
export function periodLink(
  preset: PeriodPreset | 'custom',
  period: Period,
): { range: SharedPreset } | { from: string; to: string } {
  if (isShared(preset)) return { range: preset };
  return { from: isoDay(Date.parse(period.from)), to: isoDay(Date.parse(period.to) - 1) };
}

/** A share as a whole percent, or null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** No points moved, no member was active and no voucher was claimed: nothing to judge yet. */
export function hasActivity({ circulation, engagement, vouchers }: ProgramSummary): boolean {
  return (
    circulation.earned + circulation.redeemed + circulation.reversed > 0 ||
    engagement.activeMembers > 0 ||
    vouchers.claimed + vouchers.redeemed + vouchers.expiredUnused > 0
  );
}

export interface Watch {
  tone: 'warning' | 'info';
  text: string;
}

/**
 * Thresholds for "What to watch". Rough rules of thumb, not targets: each only flags something
 * worth a look.
 */
export const WATCH = {
  /** Reversals above this share of points earned suggest points are issued by mistake. */
  reversalPercent: 5,
  /** Redeeming less than this share of what was earned means points pile up unused. */
  redeemedPercent: 20,
  /** Fewer active members than this share of everyone enrolled means sign-ups aren't using it. */
  activePercent: 25,
  /** More claimed vouchers than this share expiring unused means they aren't doing their job. */
  expiredPercent: 30,
};

/** What stands out in a period, most serious first. Empty when nothing does. */
export function whatToWatch({ circulation, engagement, vouchers }: ProgramSummary): Watch[] {
  const watch: Watch[] = [];
  const reversed = share(circulation.reversed, circulation.earned);
  if (reversed !== null && reversed >= WATCH.reversalPercent)
    watch.push({
      tone: 'warning',
      text: t('insights.insights.reversalsAreReversedOfPointsEarned', {
        reversed: reversed,
      }),
    });
  const expired = share(vouchers.expiredUnused, vouchers.claimed);
  if (expired !== null && expired >= WATCH.expiredPercent)
    watch.push({
      tone: 'warning',
      text: t('insights.insights.expiredOfClaimedVouchersExpiredUnused', {
        expired: expired,
      }),
    });
  const redeemed = share(circulation.redeemed, circulation.earned);
  if (redeemed !== null && redeemed < WATCH.redeemedPercent)
    watch.push({
      tone: 'info',
      text: t('insights.insights.onlyRedeemedOfPointsEarnedWere', {
        redeemed: redeemed,
      }),
    });
  const active = share(engagement.activeMembers, engagement.enrolledMembers);
  if (active !== null && active < WATCH.activePercent)
    watch.push({
      tone: 'info',
      text: t('insights.insights.onlyActiveOfEnrolledMembersWere', {
        active: active,
      }),
    });
  return watch;
}

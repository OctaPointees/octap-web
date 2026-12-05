/**
 * Licenses and their payment (OCT-331, on Core's OCT-329/330): pure rules for the Plan & Billing
 * page, the workspace banner and license refusals. Core decides every price, date and limit; these
 * only explain them before the user runs into them.
 */
import type {
  LicenseDto,
  LicenseFeature,
  LicenseLimits,
  LicenseOrderDto,
  LicenseOrderState,
  LicensePlanDto,
  LicenseState,
  LicenseTier,
  LicenseUsage,
} from '@octap/internal-sdk';

export type { LicenseDto, LicenseOrderDto, LicensePlanDto, LicenseUsage };

/** A license's state, or `NONE` for an organization that never had one (never limited). */
export type LicenseStateOrNone = LicenseState | 'NONE';

export const STATE_LABELS: Record<LicenseStateOrNone, string> = {
  ACTIVE: 'Active',
  GRACE: 'Grace period',
  EXPIRED: 'Expired',
  NONE: 'No license',
};

export const STATE_TONES: Record<LicenseStateOrNone, string> = {
  ACTIVE: 'badge-success',
  GRACE: 'badge-warning',
  EXPIRED: 'badge-error',
  NONE: 'badge-neutral',
};

export const TIER_LABELS: Record<LicenseTier, string> = {
  TRIAL: 'Trial',
  STARTER: 'Starter',
  GROWTH: 'Growth',
  ENTERPRISE: 'Enterprise',
};

/** Core's tier order: a higher tier than the license in force is an upgrade. */
const TIER_RANK: Record<LicenseTier, number> = { TRIAL: 0, STARTER: 1, GROWTH: 2, ENTERPRISE: 3 };

export const SOURCE_LABELS: Record<LicenseDto['source'], string> = {
  TRIAL: 'Free trial',
  MIGRATION: 'Granted at launch',
  PURCHASE: 'Bought',
  ADMIN: 'Granted by OctaP',
};

/* ------------------------------------------------------------------------ Usage */

export type LimitKey = keyof LicenseLimits;

/** In the order the page lists them. */
export const LIMIT_KEYS: LimitKey[] = ['transactionsMonthly', 'members', 'apiKeys', 'teamMembers'];

export const LIMIT_LABELS: Record<LimitKey, string> = {
  transactionsMonthly: 'Transactions',
  members: 'Members',
  apiKeys: 'API keys',
  teamMembers: 'Team members',
};

/** Transactions stop at 110% of the limit; members, API keys and the team at exactly 100%. */
export const hardCapPercent = (key: LimitKey) => (key === 'transactionsMonthly' ? 110 : 100);

/** Core's rule: rounded down, so 80 is reached exactly when its warning goes out. `null`: no limit. */
export function usagePercent(used: number, allowed: number | null): number | null {
  if (allowed === null) return null;
  if (allowed <= 0) return used > 0 ? 100 : 0;
  return Math.floor((used * 100) / allowed);
}

export type MeterTone = 'neutral' | 'warning' | 'error';

/** Below 80% neutral, from 80% a warning, from 100% an error. */
export function meterTone(percent: number | null): MeterTone {
  if (percent === null || percent < 80) return 'neutral';
  return percent < 100 ? 'warning' : 'error';
}

export interface Meter {
  key: LimitKey;
  label: string;
  used: number;
  allowed: number | null;
  percent: number | null;
  /** Where the bar ends, in percent of the limit. */
  capPercent: number;
  tone: MeterTone;
}

/** The four limits with what is used of each, as the license and its usage report them. */
export function metersOf(limits: LicenseLimits, usage: LicenseUsage): Meter[] {
  return LIMIT_KEYS.map((key) => {
    const used = usage[key];
    const allowed = limits[key];
    const percent = usagePercent(used, allowed);
    return {
      key,
      label: LIMIT_LABELS[key],
      used,
      allowed,
      percent,
      capPercent: hardCapPercent(key),
      tone: meterTone(percent),
    };
  });
}

/* --------------------------------------------------------------------- Features */

export const FEATURES: LicenseFeature[] = [
  'voucher.batches',
  'voucher.approval',
  'webhooks',
  'mcp',
  'assistant',
  'sandbox',
  'membership.levels',
];

import { FEATURE_LABELS as FEATURE_LABELS_LOCAL } from '@octap/shared/license';

export { FEATURE_LABELS } from '@octap/shared/license';

/**
 * Whether new uses of a feature are allowed. An organization without a license is never limited,
 * and while the license is still loading nothing is gated (Core still decides).
 */
export function hasFeature(license: LicenseDto | null | undefined, feature: LicenseFeature) {
  return !license || license.entitlements.features.includes(feature);
}

/* ------------------------------------------------------------------ Buying */

/** What the Owner can buy: active and purchasable plans with at least one term, cheapest first. */
export function buyablePlans(plans: LicensePlanDto[]): LicensePlanDto[] {
  return plans
    .filter((plan) => plan.active && plan.purchasable && plan.termMonthsAllowed.length > 0)
    .sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || a.monthlyPriceVnd - b.monthlyPriceVnd);
}

/** Core works the amount out the same way; shown before the order exists. */
export const orderTotal = (plan: Pick<LicensePlanDto, 'monthlyPriceVnd'>, months: number) =>
  plan.monthlyPriceVnd * months;

export type PurchaseKind = 'NEW' | 'RENEWAL' | 'UPGRADE';

export interface PurchaseTiming {
  kind: PurchaseKind;
  /** When the new license starts, or `null` for "as soon as the transfer arrives". */
  startsAt: string | null;
  /** Unused paid time becomes extra days: only a bought license has any. */
  bonusDays: boolean;
}

/**
 * When a purchase starts, by Core's renewal rules (R14). The same or a lower tier follows the
 * license in force from its end while that is active or in grace; once expired, or with no license,
 * it starts when paid. A higher tier is an upgrade and starts when paid, with unused paid time added.
 * Core follows the *latest* license, which may be a renewal queued after this one: the console
 * doesn't see queued licenses yet, so this reads from the one in force.
 */
export function purchaseTiming(
  license: LicenseDto | null | undefined,
  tier: LicenseTier,
): PurchaseTiming {
  if (!license || license.state === 'EXPIRED')
    return { kind: 'NEW', startsAt: null, bonusDays: false };
  if (TIER_RANK[tier] > TIER_RANK[license.tier])
    return { kind: 'UPGRADE', startsAt: null, bonusDays: license.source === 'PURCHASE' };
  return { kind: 'RENEWAL', startsAt: license.endsAt, bonusDays: false };
}

/** How a waiting order reads beside its plan: "renewal", "upgrade", or nothing for a first license. */
export const PURCHASE_KIND_WORDS: Record<PurchaseKind, string | null> = {
  NEW: null,
  RENEWAL: 'renewal',
  UPGRADE: 'upgrade',
};

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/** `26 Jun → 26 Dec 2026`, with the year once when both ends share it. */
export function termRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const from =
    start.getFullYear() === end.getFullYear() ? dayMonth.format(start) : dayMonthYear.format(start);
  return `${from} → ${dayMonthYear.format(end)}`;
}

/** Which of the current usage the plan's limits are below (R15): adds will be refused there. */
export function limitShortfalls(
  limits: LicenseLimits,
  usage: LicenseUsage | null | undefined,
): Array<{ key: LimitKey; label: string; used: number; allowed: number }> {
  if (!usage) return [];
  return LIMIT_KEYS.flatMap((key) => {
    const allowed = limits[key];
    // Transactions reset each license month, so last month's count says nothing about the next.
    if (key === 'transactionsMonthly' || allowed === null || usage[key] <= allowed) return [];
    return [{ key, label: LIMIT_LABELS[key], used: usage[key], allowed }];
  });
}

/**
 * The features of the license in force that `plan` lacks: they stop when a license of it starts. An
 * upgrade loses nothing; with no license there is nothing to lose.
 */
export function featuresLost(
  license: LicenseDto | null | undefined,
  plan: LicensePlanDto,
): LicenseFeature[] {
  if (!license) return [];
  return license.entitlements.features.filter((f) => !plan.entitlements.features.includes(f));
}

/** What changes for a feature the new plan lacks, said before the Owner pays. */
export function featureLostMessage(planName: string, feature: LicenseFeature): string {
  if (feature === 'membership.levels')
    return `${planName} doesn't include Membership levels. When it starts, customers keep their levels, but earns get no extra points and the level settings are locked.`;
  return `${planName} doesn't include ${FEATURE_LABELS_LOCAL[feature]}: what exists keeps working, new ones are refused.`;
}

/* ------------------------------------------------------------------ Orders */

export const ORDER_STATE_LABELS: Record<LicenseOrderState, string> = {
  PENDING: 'Waiting for payment',
  PAID: 'Paid',
  CANCELED: 'Canceled',
  EXPIRED: 'Expired',
};

export const ORDER_STATE_TONES: Record<LicenseOrderState, string> = {
  PENDING: 'badge-warning',
  PAID: 'badge-success',
  CANCELED: 'badge-ghost',
  EXPIRED: 'badge-ghost',
};

/** Core reads a pending order past its 24 hours as EXPIRED; this keeps the screen in step between reads. */
export function orderStateAt(
  order: Pick<LicenseOrderDto, 'state' | 'expiresAt'>,
  now: number,
): LicenseOrderState {
  return order.state === 'PENDING' && Date.parse(order.expiresAt) <= now ? 'EXPIRED' : order.state;
}

/** The order waiting to be paid, if any: Core keeps at most one. */
export function pendingOrder(orders: LicenseOrderDto[] | undefined, now: number) {
  return orders?.find((order) => orderStateAt(order, now) === 'PENDING') ?? null;
}

/** `23:59:12` until the order expires, or `00:00:00`. */
export function countdown(expiresAt: string, now: number): string {
  const seconds = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

/** VietQR bank codes SePay uses, as people know the banks. Unknown codes show as they are. */
const BANK_NAMES: Record<string, string> = {
  VCB: 'Vietcombank',
  Vietcombank: 'Vietcombank',
  MB: 'MB Bank',
  MBBank: 'MB Bank',
  TCB: 'Techcombank',
  Techcombank: 'Techcombank',
  ACB: 'ACB',
  BIDV: 'BIDV',
  ICB: 'VietinBank',
  VietinBank: 'VietinBank',
  VPB: 'VPBank',
  VPBank: 'VPBank',
  TPB: 'TPBank',
  TPBank: 'TPBank',
  STB: 'Sacombank',
  Sacombank: 'Sacombank',
  VBA: 'Agribank',
  Agribank: 'Agribank',
  OCB: 'OCB',
  HDB: 'HDBank',
  HDBank: 'HDBank',
  SHB: 'SHB',
  VIB: 'VIB',
  MSB: 'MSB',
};

export const bankName = (code: string) => BANK_NAMES[code] ?? code;

/* ------------------------------------------------------------------ Banner */

export type BannerTone = 'info' | 'warning' | 'error';

export interface LicenseBanner {
  /** Changes with the license month and stage, so a dismissed banner comes back at the next one. */
  id: string;
  tone: BannerTone;
  title: string;
  /** EXPIRED stays until the license is renewed. */
  dismissible: boolean;
  /** What the link does: renew, or look at the usage. */
  action: 'renew' | 'usage';
}

const DAY_MS = 86_400_000;

/**
 * The one banner the workspace shows about the license, the most severe first: expired, grace,
 * transactions over the limit, the end coming (30, 7, 1 days), then any limit at 80% or more.
 * `formatDate` turns Core's ISO dates into words.
 */
export function bannerFor(
  license: LicenseDto | null | undefined,
  usage: LicenseUsage | null | undefined,
  formatDate: (iso: string) => string,
): LicenseBanner | null {
  if (!license) return null;
  const period = usage?.periodStart ?? license.startsAt;
  const name = license.planName;
  if (license.state === 'EXPIRED')
    return {
      id: `${license.id}:expired`,
      tone: 'error',
      title: `Your ${name} license has expired. New earns and paid voucher claims are refused; members keep their points and vouchers.`,
      dismissible: false,
      action: 'renew',
    };
  if (license.state === 'GRACE')
    return {
      id: `${license.id}:grace`,
      tone: 'warning',
      title: `Your ${name} license ended on ${formatDate(license.endsAt)}. New transactions stop on ${formatDate(license.graceEndsAt)} unless it's renewed.`,
      dismissible: true,
      action: 'renew',
    };
  const meters = usage ? metersOf(license.entitlements.limits, usage) : [];
  const transactions = meters.find((m) => m.key === 'transactionsMonthly');
  if (transactions && transactions.percent !== null && transactions.percent >= 100)
    return {
      id: `${license.id}:${period}:tx100`,
      tone: 'error',
      title: `This month's transactions are over your plan's limit (${transactions.percent}%). New ones stop at 110%.`,
      dismissible: true,
      action: 'usage',
    };
  const days = license.daysLeft;
  const stage = days <= 1 ? 1 : days <= 7 ? 7 : days <= 30 ? 30 : null;
  if (stage !== null)
    return {
      id: `${license.id}:days${stage}`,
      tone: stage === 30 ? 'info' : 'warning',
      title:
        days <= 0
          ? `Your ${name} license ends today.`
          : `Your ${name} license ends in ${days} day${days === 1 ? '' : 's'}, on ${formatDate(license.endsAt)}.`,
      dismissible: true,
      action: 'renew',
    };
  const high = meters
    .filter((m) => (m.percent ?? 0) >= 80)
    .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
  if (!high) return null;
  const full = (high.percent ?? 0) >= 100;
  return {
    id: `${license.id}:${period}:${high.key}:${full ? 100 : 80}`,
    tone: full ? 'error' : 'warning',
    title: full
      ? `${high.label} have reached your plan's limit. New ones are refused.`
      : `You've used ${high.percent}% of your plan's ${high.label.toLowerCase()}${high.key === 'transactionsMonthly' ? ' this month' : ''}.`,
    dismissible: true,
    action: 'usage',
  };
}

/** Days from now to an ISO date, rounded up: how a "starts on" reads. */
export const daysUntil = (iso: string, now: number) => Math.ceil((Date.parse(iso) - now) / DAY_MS);

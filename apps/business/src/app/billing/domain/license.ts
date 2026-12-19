/**
 * Licenses and their payment: pure rules for the Plan & Billing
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
  get ACTIVE() {
    return t('billing.license.active');
  },
  get GRACE() {
    return t('billing.license.gracePeriod');
  },
  get EXPIRED() {
    return t('billing.license.expired');
  },
  get NONE() {
    return t('billing.license.noLicense');
  },
};

export const STATE_TONES: Record<LicenseStateOrNone, string> = {
  ACTIVE: 'badge-success',
  GRACE: 'badge-warning',
  EXPIRED: 'badge-error',
  NONE: 'badge-neutral',
};

export const TIER_LABELS: Record<LicenseTier, string> = {
  get TRIAL() {
    return t('billing.license.trial');
  },
  get STARTER() {
    return t('billing.license.starter');
  },
  get GROWTH() {
    return t('billing.license.growth');
  },
  get ENTERPRISE() {
    return t('billing.license.enterprise');
  },
};

/** Core's tier order: a higher tier than the license in force is an upgrade. */
const TIER_RANK: Record<LicenseTier, number> = { TRIAL: 0, STARTER: 1, GROWTH: 2, ENTERPRISE: 3 };

export const SOURCE_LABELS: Record<LicenseDto['source'], string> = {
  get TRIAL() {
    return t('billing.license.freeTrial');
  },
  get MIGRATION() {
    return t('billing.license.grantedAtLaunch');
  },

  get PURCHASE() {
    return t('billing.license.bought');
  },
  get ADMIN() {
    return t('billing.license.grantedByOctap');
  },
};

/* ------------------------------------------------------------------------ Usage */

export type LimitKey = keyof LicenseLimits;

/** In the order the page lists them. */
export const LIMIT_KEYS: LimitKey[] = [
  'transactionsMonthly',
  'members',
  'apiKeys',
  'teamMembers',
  'assistantTokensMonthly',
];

/** Counted per license month, so they start again each month. */
export const isMonthly = (key: LimitKey) =>
  key === 'transactionsMonthly' || key === 'assistantTokensMonthly';

export const LIMIT_LABELS: Record<LimitKey, string> = {
  get transactionsMonthly() {
    return t('billing.license.transactions');
  },
  get members() {
    return t('billing.license.members');
  },
  get apiKeys() {
    return t('billing.license.apiKeys');
  },
  get teamMembers() {
    return t('billing.license.teamMembers');
  },
  get assistantTokensMonthly() {
    return t('billing.license.aiTokens');
  },
};

/** Transactions stop at 110% of the limit; everything else, AI tokens included, at 100%. */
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

/**
 * The limits with what is used of each, as the license and its usage report them. A license granted
 * before the AI token limit existed has none (no limit).
 */
export function metersOf(limits: LicenseLimits, usage: LicenseUsage): Meter[] {
  return LIMIT_KEYS.map((key) => {
    const used = usage[key] ?? 0;
    const allowed = limits[key] ?? null;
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
import { dateFormat, t } from '@octap/shared/i18n';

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
    .sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || shownPrice(a) - shownPrice(b));
}

type Priced = Pick<LicensePlanDto, 'monthlyPriceVnd' | 'listPriceVnd'>;

/**
 * The monthly price the console shows: the plan's list price when it has one, else the price
 * charged. Since 2026-12-20 Starter and Growth charge a token amount (9,000 and 19,000 VND) and
 * show their list prices; the payment step shows the order's real amount, the one to transfer.
 */
export const shownPrice = (plan: Priced) => plan.listPriceVnd ?? plan.monthlyPriceVnd;

/** The total shown before the order exists, at the shown price. */
export const shownTotal = (plan: Priced, months: number) => shownPrice(plan) * months;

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
  get RENEWAL() {
    return t('billing.license.renewal');
  },
  get UPGRADE() {
    return t('billing.license.upgrade');
  },
};

const dayMonth = () => dateFormat({ day: '2-digit', month: 'short' });
const dayMonthYear = () =>
  dateFormat({
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

/** `26 Jun → 26 Dec 2026`, with the year once when both ends share it. */
export function termRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const from =
    start.getFullYear() === end.getFullYear()
      ? dayMonth().format(start)
      : dayMonthYear().format(start);
  return `${from} → ${dayMonthYear().format(end)}`;
}

/** Which of the current usage the plan's limits are below (R15): adds will be refused there. */
export function limitShortfalls(
  limits: LicenseLimits,
  usage: LicenseUsage | null | undefined,
): Array<{ key: LimitKey; label: string; used: number; allowed: number }> {
  if (!usage) return [];
  return LIMIT_KEYS.flatMap((key) => {
    const allowed = limits[key] ?? null;
    // Monthly counts start again, so last month's says nothing about the next.
    if (isMonthly(key) || allowed === null || usage[key] <= allowed) return [];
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
    return t('billing.license.plannameDoesntIncludeMembershipLevelsWhe', {
      planName: planName,
    });
  return t('billing.license.plannameDoesntIncludeFeatureWhatExists', {
    planName: planName,
    feature: FEATURE_LABELS_LOCAL[feature],
  });
}

/* ------------------------------------------------------------------ Orders */

export const ORDER_STATE_LABELS: Record<LicenseOrderState, string> = {
  get PENDING() {
    return t('billing.license.waitingForPayment');
  },
  get PAID() {
    return t('billing.license.paid');
  },
  get CANCELED() {
    return t('billing.license.canceled');
  },
  get EXPIRED() {
    return t('billing.license.expired');
  },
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
  get VCB() {
    return t('billing.license.vietcombank');
  },
  get Vietcombank() {
    return t('billing.license.vietcombank');
  },
  get MB() {
    return t('billing.license.mbBank');
  },
  get MBBank() {
    return t('billing.license.mbBank');
  },
  get TCB() {
    return t('billing.license.techcombank');
  },
  get Techcombank() {
    return t('billing.license.techcombank');
  },

  ACB: 'ACB',
  BIDV: 'BIDV',
  get ICB() {
    return t('billing.license.vietinbank');
  },
  get VietinBank() {
    return t('billing.license.vietinbank');
  },
  get VPB() {
    return t('billing.license.vpbank');
  },
  get VPBank() {
    return t('billing.license.vpbank');
  },
  get TPB() {
    return t('billing.license.tpbank');
  },
  get TPBank() {
    return t('billing.license.tpbank');
  },
  get STB() {
    return t('billing.license.sacombank');
  },
  get Sacombank() {
    return t('billing.license.sacombank');
  },
  get VBA() {
    return t('billing.license.agribank');
  },
  get Agribank() {
    return t('billing.license.agribank');
  },

  OCB: 'OCB',
  get HDB() {
    return t('billing.license.hdbank');
  },
  get HDBank() {
    return t('billing.license.hdbank');
  },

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
      title: t('billing.license.yourNameLicenseHasExpiredNew', {
        name: name,
      }),
      dismissible: false,
      action: 'renew',
    };
  if (license.state === 'GRACE')
    return {
      id: `${license.id}:grace`,
      tone: 'warning',
      title: t('billing.license.yourNameLicenseEndedOnEndsat', {
        name: name,
        endsAt: formatDate(license.endsAt),
        graceEndsAt: formatDate(license.graceEndsAt),
      }),
      dismissible: true,
      action: 'renew',
    };
  const meters = usage ? metersOf(license.entitlements.limits, usage) : [];
  const transactions = meters.find((m) => m.key === 'transactionsMonthly');
  if (transactions && transactions.percent !== null && transactions.percent >= 100)
    return {
      id: `${license.id}:${period}:tx100`,
      tone: 'error',
      title: t('billing.license.thisMonthsTransactionsAreOverYour', {
        percent: transactions.percent,
      }),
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
          ? t('billing.license.yourNameLicenseEndsToday', {
              name: name,
            })
          : t('billing.license.licenseEndsIn', {
              name,
              count: days,
              endsAt: formatDate(license.endsAt),
            }),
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
      ? t('billing.license.labelHaveReachedYourPlansLimit', {
          label: high.label,
        })
      : t(
          isMonthly(high.key)
            ? 'billing.license.usedPercentThisMonth'
            : 'billing.license.usedPercent',
          { percent: high.percent, label: high.label.toLowerCase() },
        ),
    dismissible: true,
    action: 'usage',
  };
}

/** Days from now to an ISO date, rounded up: how a "starts on" reads. */
export const daysUntil = (iso: string, now: number) => Math.ceil((Date.parse(iso) - now) / DAY_MS);

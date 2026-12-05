/**
 * Licenses, plans and bank transfers for the System Admin (OCT-332, on Core's OCT-329/330/346):
 * labels and pure rules. Core decides; these explain.
 */
import type {
  LicenseEntitlements,
  LicenseFeature,
  LicenseLimits,
  LicensePlanDto,
  LicenseTier,
  PaymentTransferDto,
  PaymentTransferStatus,
  PlatformLicenseState,
} from '@octap/internal-sdk';

export const TIERS: LicenseTier[] = ['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'];
const TIER_RANK: Record<LicenseTier, number> = { TRIAL: 0, STARTER: 1, GROWTH: 2, ENTERPRISE: 3 };

export const TIER_LABELS: Record<LicenseTier, string> = {
  TRIAL: 'Trial',
  STARTER: 'Starter',
  GROWTH: 'Growth',
  ENTERPRISE: 'Enterprise',
};

export const STATE_LABELS: Record<PlatformLicenseState, string> = {
  ACTIVE: 'Active',
  GRACE: 'Grace',
  EXPIRED: 'Expired',
  NONE: 'No license',
};

export const STATE_TONES: Record<PlatformLicenseState, string> = {
  ACTIVE: 'badge-success',
  GRACE: 'badge-warning',
  EXPIRED: 'badge-error',
  NONE: 'badge-neutral',
};

export const SOURCE_LABELS = {
  TRIAL: 'Trial',
  MIGRATION: 'Migration',
  PURCHASE: 'Purchase',
  ADMIN: 'Admin grant',
} as const;

export type LimitKey = keyof LicenseLimits;
export const LIMIT_KEYS: LimitKey[] = ['transactionsMonthly', 'members', 'apiKeys', 'teamMembers'];
export const LIMIT_LABELS: Record<LimitKey, string> = {
  transactionsMonthly: 'Transactions / month',
  members: 'Members',
  apiKeys: 'API keys',
  teamMembers: 'Team members',
};
export const LIMIT_SHORT: Record<LimitKey, string> = {
  transactionsMonthly: 'Tx',
  members: 'Members',
  apiKeys: 'API keys',
  teamMembers: 'Team',
};

export const FEATURES: LicenseFeature[] = [
  'voucher.batches',
  'voucher.approval',
  'webhooks',
  'mcp',
  'assistant',
  'sandbox',
  'membership.levels',
];
export const FEATURE_LABELS: Record<LicenseFeature, string> = {
  'voucher.batches': 'Voucher batches',
  'voucher.approval': 'Voucher approval',
  webhooks: 'Webhooks',
  mcp: 'MCP apps',
  assistant: 'Assistant',
  sandbox: 'Sandbox keys',
  'membership.levels': 'Membership levels',
};

const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
export const fmtVnd = (amount: number) => vnd.format(amount);
export const fmtNumber = (n: number) => n.toLocaleString('en-US');
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDay = (iso: string) => day.format(new Date(iso));
const moment = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
export const fmtMoment = (iso: string) => moment.format(new Date(iso));

/** Below 80% neutral, from 80% a warning, from 100% an error, as Core's warnings go. */
export const usageTone = (percent: number | null) =>
  percent === null || percent < 80 ? 'neutral' : percent < 100 ? 'warning' : 'error';

/** Used as a whole percent of allowed; null when unlimited, 100 when nothing is allowed. */
export const percentOf = (used: number, allowed: number | null) =>
  allowed === null ? null : allowed <= 0 ? 100 : Math.floor((used * 100) / allowed);

/* ------------------------------------------------------------------- Grants */

export interface GrantPreview {
  kind: 'NEW' | 'RENEWAL' | 'UPGRADE';
  /** `null`: starts now. */
  startsAt: string | null;
}

/**
 * What a grant does, by Core's renewal rules: the same or a lower tier follows the license in force
 * from its end (while active or in grace); a higher tier starts now, with the value left on paid
 * licenses added as days; with no license, or an expired one, it starts now.
 */
export function grantPreview(
  current: { tier: LicenseTier; state: string; endsAt: string } | null,
  tier: LicenseTier,
): GrantPreview {
  if (!current || current.state === 'EXPIRED') return { kind: 'NEW', startsAt: null };
  if (TIER_RANK[tier] > TIER_RANK[current.tier]) return { kind: 'UPGRADE', startsAt: null };
  return { kind: 'RENEWAL', startsAt: current.endsAt };
}

/** Plans an admin can grant: active, and never the trial (Core refuses it). */
export const grantablePlans = (plans: LicensePlanDto[]) =>
  plans.filter((plan) => plan.active && plan.tier !== 'TRIAL');

/** Core refuses to turn off the last active trial plan: an approval always needs one. */
export function isLastActiveTrial(plan: LicensePlanDto, plans: LicensePlanDto[]) {
  return (
    plan.tier === 'TRIAL' &&
    plan.active &&
    plans.filter((p) => p.tier === 'TRIAL' && p.active).length === 1
  );
}

/* -------------------------------------------------------------- Plan form */

export interface PlanDraft {
  tier: LicenseTier;
  name: string;
  monthlyPriceVnd: string;
  termMonthsAllowed: number[];
  durationDays: string;
  limits: Record<LimitKey, string>;
  /** Limits left empty mean no limit. */
  features: LicenseFeature[];
  purchasable: boolean;
  active: boolean;
}

export const TERM_CHOICES = [1, 3, 6, 12, 24, 36];

export const emptyPlanDraft = (): PlanDraft => ({
  tier: 'STARTER',
  name: '',
  monthlyPriceVnd: '',
  termMonthsAllowed: [3, 6, 12],
  durationDays: '',
  limits: { transactionsMonthly: '', members: '', apiKeys: '', teamMembers: '' },
  features: [],
  purchasable: true,
  active: true,
});

export function planDraftOf(plan: LicensePlanDto): PlanDraft {
  const limit = (value: number | null) => (value === null ? '' : String(value));
  return {
    tier: plan.tier,
    name: plan.name,
    monthlyPriceVnd: String(plan.monthlyPriceVnd),
    termMonthsAllowed: [...plan.termMonthsAllowed].sort((a, b) => a - b),
    durationDays: plan.durationDays === null ? '' : String(plan.durationDays),
    limits: {
      transactionsMonthly: limit(plan.entitlements.limits.transactionsMonthly),
      members: limit(plan.entitlements.limits.members),
      apiKeys: limit(plan.entitlements.limits.apiKeys),
      teamMembers: limit(plan.entitlements.limits.teamMembers),
    },
    features: [...plan.entitlements.features],
    purchasable: plan.purchasable,
    active: plan.active,
  };
}

const isWhole = (value: string) => /^\d+$/.test(value.trim());

/** What is wrong with the draft, by field; empty when it can be saved. */
export function planProblems(draft: PlanDraft): Partial<Record<string, string>> {
  const problems: Partial<Record<string, string>> = {};
  if (!draft.name.trim()) problems.name = 'Give the plan a name.';
  if (!isWhole(draft.monthlyPriceVnd)) problems.monthlyPriceVnd = 'A whole number of đồng.';
  if (draft.tier === 'TRIAL' && !isWhole(draft.durationDays))
    problems.durationDays = 'How many days the trial lasts.';
  if (draft.purchasable && draft.tier !== 'TRIAL' && !draft.termMonthsAllowed.length)
    problems.termMonthsAllowed = 'A plan on sale needs at least one term.';
  for (const key of LIMIT_KEYS) {
    const value = draft.limits[key].trim();
    if (value && !isWhole(value)) problems[key] = 'A whole number, or empty for no limit.';
  }
  return problems;
}

/** The draft as Core takes it. Call only once `planProblems` is empty. */
export function planInput(draft: PlanDraft) {
  const limit = (value: string) => (value.trim() ? Number(value.trim()) : null);
  const entitlements: LicenseEntitlements = {
    features: FEATURES.filter((f) => draft.features.includes(f)),
    limits: {
      transactionsMonthly: limit(draft.limits.transactionsMonthly),
      members: limit(draft.limits.members),
      apiKeys: limit(draft.limits.apiKeys),
      teamMembers: limit(draft.limits.teamMembers),
    },
  };
  const trial = draft.tier === 'TRIAL';
  return {
    name: draft.name.trim(),
    monthlyPriceVnd: Number(draft.monthlyPriceVnd.trim()),
    termMonthsAllowed: trial ? [] : [...draft.termMonthsAllowed].sort((a, b) => a - b),
    durationDays: trial ? Number(draft.durationDays.trim()) : null,
    entitlements,
    purchasable: trial ? false : draft.purchasable,
    active: draft.active,
  };
}

/* ---------------------------------------------------------------- Transfers */

export const TRANSFER_STATUS_LABELS: Record<PaymentTransferStatus, string> = {
  RECEIVED: 'Processing',
  MATCHED: 'Matched',
  UNMATCHED: 'Unmatched',
  REFUNDED: 'Refunded',
  IGNORED: 'Ignored',
};

export const TRANSFER_STATUS_TONES: Record<PaymentTransferStatus, string> = {
  RECEIVED: 'badge-info',
  MATCHED: 'badge-success',
  UNMATCHED: 'badge-warning',
  REFUNDED: 'badge-ghost',
  IGNORED: 'badge-ghost',
};

/** Why Core couldn't match a transfer, in words. */
export const REASON_LABELS: Record<string, string> = {
  NO_CODE: 'No payment code',
  UNKNOWN_CODE: 'Code matches no order',
  ORDER_ALREADY_PAID: 'Order already paid',
  ORDER_CANCELED: 'Order was canceled',
  ORDER_EXPIRED: 'Paid after 24 hours',
  UNDERPAID: 'Less than the order',
  PROCESSING_ERROR: "Couldn't be processed",
};

export const reasonLabel = (reason: string | null) =>
  reason ? (REASON_LABELS[reason] ?? reason) : '—';

/** What can still be sent back: all of an unmatched transfer, or a matched one's overpayment. */
export function refundable(
  transfer: Pick<PaymentTransferDto, 'status' | 'amountVnd' | 'overpaidVnd' | 'refundedVnd'>,
) {
  if (transfer.status === 'UNMATCHED')
    return Math.max(0, transfer.amountVnd - transfer.refundedVnd);
  if (transfer.status === 'MATCHED')
    return Math.max(0, transfer.overpaidVnd - transfer.refundedVnd);
  return 0;
}

/** The smallest reason Core's audit trail is worth anything with. */
export const MIN_REASON = 5;

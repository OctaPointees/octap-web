/**
 * Licenses, plans and bank transfers for the System Admin: labels and pure rules. Core decides; these explain.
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
import { dateFormat, fmt, t } from '@octap/shared/i18n';

export const TIERS: LicenseTier[] = ['TRIAL', 'STARTER', 'GROWTH', 'ENTERPRISE'];
const TIER_RANK: Record<LicenseTier, number> = { TRIAL: 0, STARTER: 1, GROWTH: 2, ENTERPRISE: 3 };

export const TIER_LABELS: Record<LicenseTier, string> = {
  get TRIAL() {
    return t('billing.domain.trial');
  },
  get STARTER() {
    return t('billing.domain.starter');
  },
  get GROWTH() {
    return t('billing.domain.growth');
  },
  get ENTERPRISE() {
    return t('billing.domain.enterprise');
  },
};

export const STATE_LABELS: Record<PlatformLicenseState, string> = {
  get ACTIVE() {
    return t('billing.domain.active');
  },
  get GRACE() {
    return t('billing.domain.grace');
  },
  get EXPIRED() {
    return t('billing.domain.expired');
  },
  get NONE() {
    return t('billing.domain.noLicense');
  },
};

export const STATE_TONES: Record<PlatformLicenseState, string> = {
  ACTIVE: 'badge-success',
  GRACE: 'badge-warning',
  EXPIRED: 'badge-error',
  NONE: 'badge-neutral',
};

export const SOURCE_LABELS = {
  get TRIAL() {
    return t('billing.domain.trial');
  },
  get MIGRATION() {
    return t('billing.domain.migration');
  },
  get PURCHASE() {
    return t('billing.domain.purchase');
  },
  get ADMIN() {
    return t('billing.domain.adminGrant');
  },
} as const;

export type LimitKey = keyof LicenseLimits;
export const LIMIT_KEYS: LimitKey[] = [
  'transactionsMonthly',
  'members',
  'apiKeys',
  'teamMembers',
  'assistantTokensMonthly',
];
export const LIMIT_LABELS: Record<LimitKey, string> = {
  get transactionsMonthly() {
    return t('billing.domain.transactionsMonth');
  },

  get members() {
    return t('billing.domain.members');
  },
  get apiKeys() {
    return t('billing.domain.apiKeys');
  },
  get teamMembers() {
    return t('billing.domain.teamMembers');
  },
  get assistantTokensMonthly() {
    return t('billing.domain.aiTokensMonth');
  },
};
export const LIMIT_SHORT: Record<LimitKey, string> = {
  transactionsMonthly: 'Tx',
  get members() {
    return t('billing.domain.members');
  },
  get apiKeys() {
    return t('billing.domain.apiKeys');
  },

  get teamMembers() {
    return t('billing.domain.team');
  },
  get assistantTokensMonthly() {
    return t('billing.domain.aiTokens');
  },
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
  get 'voucher.batches'() {
    return t('billing.domain.voucherBatches');
  },

  get 'voucher.approval'() {
    return t('billing.domain.voucherApproval');
  },

  get webhooks() {
    return t('billing.domain.webhooks');
  },
  get mcp() {
    return t('billing.domain.mcpApps');
  },

  get assistant() {
    return t('billing.domain.assistant');
  },
  get sandbox() {
    return t('billing.domain.sandboxKeys');
  },

  get 'membership.levels'() {
    return t('billing.domain.membershipLevels');
  },
};

const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
export const fmtVnd = (amount: number) => vnd.format(amount);
export const fmtNumber = (n: number) => fmt.number(n);
const day = () => dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDay = (iso: string) => day().format(new Date(iso));
const moment = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
export const fmtMoment = (iso: string) => moment().format(new Date(iso));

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
  /** The price Owners see; empty: they see the real one. */
  listPriceVnd: string;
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
  listPriceVnd: '',
  termMonthsAllowed: [3, 6, 12],
  durationDays: '',
  limits: {
    transactionsMonthly: '',
    members: '',
    apiKeys: '',
    teamMembers: '',
    assistantTokensMonthly: '',
  },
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
    listPriceVnd: plan.listPriceVnd === null ? '' : String(plan.listPriceVnd),
    termMonthsAllowed: [...plan.termMonthsAllowed].sort((a, b) => a - b),
    durationDays: plan.durationDays === null ? '' : String(plan.durationDays),
    limits: {
      transactionsMonthly: limit(plan.entitlements.limits.transactionsMonthly),
      members: limit(plan.entitlements.limits.members),
      apiKeys: limit(plan.entitlements.limits.apiKeys),
      teamMembers: limit(plan.entitlements.limits.teamMembers),
      assistantTokensMonthly: limit(plan.entitlements.limits.assistantTokensMonthly ?? null),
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
  if (!draft.name.trim()) problems.name = t('billing.domain.giveThePlanAName');
  if (!isWhole(draft.monthlyPriceVnd))
    problems.monthlyPriceVnd = t('billing.domain.aWholeNumberOfNg');
  if (draft.listPriceVnd.trim() && !isWhole(draft.listPriceVnd))
    problems.listPriceVnd = t('billing.domain.aWholeNumberOfNg');
  if (draft.tier === 'TRIAL' && !isWhole(draft.durationDays))
    problems.durationDays = t('billing.domain.howManyDaysTheTrialLasts');
  if (draft.purchasable && draft.tier !== 'TRIAL' && !draft.termMonthsAllowed.length)
    problems.termMonthsAllowed = t('billing.domain.aPlanOnSaleNeedsAt');
  for (const key of LIMIT_KEYS) {
    const value = draft.limits[key].trim();
    if (value && !isWhole(value)) problems[key] = t('billing.domain.aWholeNumberOrEmptyFor');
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
      assistantTokensMonthly: limit(draft.limits.assistantTokensMonthly),
    },
  };
  const trial = draft.tier === 'TRIAL';
  return {
    name: draft.name.trim(),
    monthlyPriceVnd: Number(draft.monthlyPriceVnd.trim()),
    listPriceVnd: draft.listPriceVnd.trim() ? Number(draft.listPriceVnd.trim()) : null,
    termMonthsAllowed: trial ? [] : [...draft.termMonthsAllowed].sort((a, b) => a - b),
    durationDays: trial ? Number(draft.durationDays.trim()) : null,
    entitlements,
    purchasable: trial ? false : draft.purchasable,
    active: draft.active,
  };
}

/* ---------------------------------------------------------------- Transfers */

export const TRANSFER_STATUS_LABELS: Record<PaymentTransferStatus, string> = {
  get RECEIVED() {
    return t('billing.domain.processing');
  },
  get MATCHED() {
    return t('billing.domain.matched');
  },
  get UNMATCHED() {
    return t('billing.domain.unmatched');
  },
  get REFUNDED() {
    return t('billing.domain.refunded');
  },
  get IGNORED() {
    return t('billing.domain.ignored');
  },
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
  get NO_CODE() {
    return t('billing.domain.noPaymentCode');
  },
  get UNKNOWN_CODE() {
    return t('billing.domain.codeMatchesNoOrder');
  },
  get ORDER_ALREADY_PAID() {
    return t('billing.domain.orderAlreadyPaid');
  },
  get ORDER_CANCELED() {
    return t('billing.domain.orderWasCanceled');
  },
  get ORDER_EXPIRED() {
    return t('billing.domain.paidAfter24Hours');
  },
  get UNDERPAID() {
    return t('billing.domain.lessThanTheOrder');
  },
  get PROCESSING_ERROR() {
    return t('billing.domain.couldntBeProcessed');
  },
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

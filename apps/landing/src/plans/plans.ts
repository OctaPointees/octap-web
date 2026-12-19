/**
 * The plans page's data: Core's public catalogue (`GET /v1/license-plans`), so octap.biz/plans
 * always shows what the console sells. No React here, so `node --test` can check it.
 */

/** A plan as Core's public route answers it (`PublicLicensePlanDto` in `@octap/contracts`). */
export interface PublicPlan {
  tier: 'TRIAL' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';
  name: string;
  /** The monthly price the console shows, in VND. 0 for the trial and contract plans. */
  monthlyPriceVnd: number;
  termMonthsAllowed: number[];
  durationDays: number | null;
  entitlements: {
    features: string[];
    limits: Record<LimitKey, number | null>;
  };
  purchasable: boolean;
}

/** The features in the order the page lists them; labels are the console's (`shared:license.license.*`). */
export const FEATURES = [
  ['voucher.batches', 'voucherBatches'],
  ['webhooks', 'webhooks'],
  ['sandbox', 'sandboxKeys'],
  ['voucher.approval', 'voucherApproval'],
  ['membership.levels', 'membershipLevels'],
  ['mcp', 'mcpApps'],
  ['assistant', 'assistant'],
] as const;

export const LIMITS = [
  'transactionsMonthly',
  'members',
  'apiKeys',
  'teamMembers',
  'assistantTokensMonthly',
] as const;
export type LimitKey = (typeof LIMITS)[number];

/** How a plan is had: free for a while, bought by the month, or by contract. */
export type PlanKind = 'trial' | 'monthly' | 'contract';

export function planKind(plan: PublicPlan): PlanKind {
  if (plan.tier === 'TRIAL') return 'trial';
  return plan.purchasable && plan.termMonthsAllowed.length > 0 ? 'monthly' : 'contract';
}

const RANK: Record<PublicPlan['tier'], number> = { TRIAL: 0, STARTER: 1, GROWTH: 2, ENTERPRISE: 3 };

/** Trial first, Enterprise last; within a tier, cheapest first. Unknown fields are dropped. */
export function sortPlans(plans: PublicPlan[]): PublicPlan[] {
  return plans
    .filter((plan) => plan && plan.tier in RANK && plan.entitlements)
    .sort((a, b) => RANK[a.tier] - RANK[b.tier] || a.monthlyPriceVnd - b.monthlyPriceVnd);
}

/**
 * The plan to mark as the usual choice: the cheapest one bought by the month that includes every
 * feature the catalogue has, so the mark follows the catalogue instead of a tier name.
 */
export function suggestedPlan(plans: PublicPlan[]): PublicPlan | undefined {
  const every = new Set(plans.flatMap((plan) => plan.entitlements.features));
  return plans
    .filter((plan) => planKind(plan) === 'monthly')
    .filter((plan) => [...every].every((feature) => plan.entitlements.features.includes(feature)))
    .sort((a, b) => a.monthlyPriceVnd - b.monthlyPriceVnd)[0];
}

/** A feature the plan has that the plan before it doesn't: what moving up adds. */
export function addedFeatures(plan: PublicPlan, previous: PublicPlan | undefined): string[] {
  if (!previous) return [];
  return plan.entitlements.features.filter((f) => !previous.entitlements.features.includes(f));
}

/** Core's public catalogue. Throws on a network error or a non-2xx answer. */
export async function fetchPlans(coreUrl: string, signal?: AbortSignal): Promise<PublicPlan[]> {
  const response = await fetch(`${coreUrl}/v1/license-plans`, { signal });
  if (!response.ok) throw new Error(`Core answered ${response.status}`);
  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new Error('Core answered something other than a list');
  return sortPlans(body as PublicPlan[]);
}

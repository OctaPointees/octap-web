import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { RewardInput } from '../domain/draft';

/** Waits for typing to pause before asking Core again. */
const PLAN_DEBOUNCE_MS = 500;

function useDebounced<T>(value: T, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * "Before you activate": Core's voucher plan for the draft as it stands (how many members can
 * afford it now, how past vouchers were used, the most it can cost). Read-only; nothing is saved.
 * Asks only once the draft is complete enough to save.
 */
export function useVoucherPlan(input: RewardInput | undefined, campaignId?: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const plan = input && {
    voucher: {
      code: input.code,
      title: input.title,
      pointsCost: input.pointsCost,
      // Core plans costs only for fixed amounts. The kinds it doesn't store as a discount type
      // (free delivery, buy X get Y, special price, custom) have no fixed cost either.
      discountType: input.discountType ?? 'FREE_ITEM',
      ...(input.discountValue && { discountValue: input.discountValue }),
      totalSupply: input.totalSupply,
      perMemberLimit: input.perMemberLimit,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      validForDays: input.validForDays,
      ...(campaignId && { campaignId }),
    },
  };
  // Debounced as text: the object is new on every render, the text only when the draft changes.
  const settled = useDebounced(plan ? JSON.stringify(plan) : '', PLAN_DEBOUNCE_MS);
  const body = useMemo(
    () => (settled ? (JSON.parse(settled) as NonNullable<typeof plan>) : undefined),
    [settled],
  );
  return useQuery({
    queryKey: ['console', 'organization', organizationId, 'voucher-plan', body],
    queryFn: () => unwrap(api.console.voucherPlan({ organizationId, body: body! })),
    enabled: !!body,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

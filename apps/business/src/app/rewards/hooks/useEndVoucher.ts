import { useMutation, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { rewardKeys } from './useRewards';

/** The copies ending this voucher would affect, read fresh each time the dialog opens (Owner only). */
export function useEndPreview(voucherId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: [...rewardKeys.copies(organizationId, voucherId ?? ''), 'end-preview'] as const,
    enabled: !!voucherId,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: async () =>
      (await unwrap(api.console.end({ organizationId, id: voucherId!, body: { dryRun: true } })))
        .copies,
  });
}

/**
 * Ends the voucher now (Owner only), refunding the unused copies bought with points when asked.
 * The catalog, its copies and members' balances are read again afterwards.
 */
export function useEndVoucher() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: {
      invalidates: [
        rewardKeys.list(organizationId),
        rewardKeys.copies(organizationId),
        memberKeys.all(organizationId),
      ],
    },
    mutationFn: (input: { voucherId: string; refundUnused: boolean }) =>
      unwrap(
        api.console.end({
          organizationId,
          id: input.voucherId,
          body: { refundUnused: input.refundUnused },
        }),
      ),
  });
}

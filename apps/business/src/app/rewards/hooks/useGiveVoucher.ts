import { useMutation, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { givePicks, giveProgress } from '../domain/give';
import { rewardKeys } from './useRewards';

const NAME_MATCHES = 8;

/**
 * Members to give a voucher to, from two characters on: Core's search by name, email or phone,
 * and the member whose external id is exactly what was typed, first.
 */
export function useGiveMemberSearch(q: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const query = q.trim();
  return useQuery({
    queryKey: [...memberKeys.all(organizationId), 'give-search', query] as const,
    enabled: query.length >= 2,
    queryFn: async () => {
      const [byName, byExternalId] = await Promise.all([
        unwrap(api.console.listMembers({ organizationId, q: query, limit: NAME_MATCHES })),
        unwrap(api.console.listMembers({ organizationId, externalMemberId: query, limit: 1 })),
      ]);
      return givePicks(byName.items, byExternalId.items);
    },
    staleTime: 30_000,
  });
}

/**
 * Gives one member a copy (Owner only). The caller owns the idempotency key, so a retry after no
 * answer resumes the same give. The copies, the catalog's counts and the member's vouchers are
 * read again afterwards.
 */
export function useGiveVoucher(voucherId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: {
      invalidates: [rewardKeys.copies(organizationId, voucherId), rewardKeys.list(organizationId)],
    },
    mutationFn: (input: { memberId: string; reason: string; idempotencyKey: string }) =>
      unwrap(
        api.console.give({
          organizationId,
          id: voucherId,
          body: {
            organizationEndUserId: input.memberId,
            reason: input.reason.trim(),
            idempotencyKey: input.idempotencyKey,
          },
        }),
      ),
  });
}

/**
 * The given copy, read again every two seconds until the ledger records it (or it is cancelled),
 * so the dialog can show the chain step finish.
 */
export function useGivenCopy(voucherId: string, serialCode: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: [...rewardKeys.copies(organizationId, voucherId), 'given', serialCode] as const,
    enabled: !!serialCode,
    queryFn: async () => {
      const page = await unwrap(
        api.console.copies({ organizationId, id: voucherId, serial: serialCode!, limit: 1 }),
      );
      return page.items.find((copy) => copy.serialCode === serialCode);
    },
    refetchInterval: (query) => (giveProgress(query.state.data) === 'issuing' ? 2000 : false),
  });
}

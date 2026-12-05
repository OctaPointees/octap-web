import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import type {
  ConsoleLedgerTransactionsResponse,
  LoyaltyTxStatus,
  LoyaltyTxType,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { rangeBounds, type TransactionRange } from '../domain/transactions';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { maskPhone } from '@octap/shared/utils';

export type Transaction = ConsoleLedgerTransactionsResponse['items'][number];

/** What Core filters the list by. An empty value means any. */
export interface TransactionFilters {
  type: LoyaltyTxType | '';
  status: LoyaltyTxStatus | '';
  range: TransactionRange;
}

export const PAGE_SIZE = 25;

export const transactionKeys = {
  all: (organizationId: string) =>
    ['console', 'organization', organizationId, 'transactions'] as const,
  list: (organizationId: string, filters: TransactionFilters, cursor: string) =>
    [...transactionKeys.all(organizationId), filters, cursor] as const,
};

/**
 * One page of the organization's transactions, newest first, across every member. The previous
 * page stays on screen while the next one loads. Owners and Developers can read it.
 */
export function useTransactions(filters: TransactionFilters, cursor: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: transactionKeys.list(organizationId, filters, cursor),
    queryFn: () =>
      unwrap(
        api.console.transactionsLedger({
          organizationId,
          limit: String(PAGE_SIZE),
          cursor: cursor || undefined,
          type: filters.type || undefined,
          status: filters.status || undefined,
          ...rangeBounds(filters.range),
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

/**
 * Names for the members on a page. Core's rows carry only the member's ID, so each member is
 * looked up once, in the same cache the member panel uses.
 */
export function useMemberNames(memberIds: string[]) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const ids = [...new Set(memberIds)];
  const results = useQueries({
    queries: ids.map((memberId) => ({
      queryKey: memberKeys.detail(organizationId, memberId),
      queryFn: () => unwrap(api.console.detailMembers({ organizationId, memberId })),
      staleTime: 5 * 60_000,
    })),
  });
  return new Map(
    ids.map((id, index) => {
      const member = results[index]?.data;
      return [
        id,
        member ? (member.displayName ?? member.email ?? maskPhone(member.phoneNumber)) : undefined,
      ];
    }),
  );
}

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

/** Members per page of the list, and transactions per page of one member's history. */
export const MEMBERS_PAGE_SIZE = 50;

export interface MemberFilters {
  q?: string;
  status?: 'ACTIVE' | 'BLOCKED';
}

export const memberKeys = {
  all: (organizationId: string) => ['partners', 'members', organizationId] as const,
  list: (organizationId: string, filters: MemberFilters) =>
    [...memberKeys.all(organizationId), 'list', filters] as const,
  detail: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'detail', memberId] as const,
  transactions: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'transactions', memberId] as const,
};

/*
 * Every read below is recorded in the organization's audit log (`platform.members.read`), so none
 * is read again behind the admin's back: no refetch on focus, kept until Reload.
 */
const recorded = { staleTime: Infinity, refetchOnWindowFocus: false } as const;

/** The organization's members, newest first, a page at a time, searched and filtered by Core. */
export function usePartnerMembers(organizationId: string, filters: MemberFilters) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: memberKeys.list(organizationId, filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.listMembers({
          organizationId,
          ...filters,
          cursor: pageParam,
          limit: MEMBERS_PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(organizationId),
    ...recorded,
  });
}

/** One member, with their balance. */
export function usePartnerMember(organizationId: string, memberId: string) {
  const { api } = useAuth();
  return useQuery({
    queryKey: memberKeys.detail(organizationId, memberId),
    queryFn: () => unwrap(api.platform.detailMembers({ organizationId, memberId })),
    enabled: Boolean(organizationId && memberId),
    ...recorded,
  });
}

/** One member's points history, newest first, a page at a time. */
export function usePartnerMemberTransactions(organizationId: string, memberId: string) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: memberKeys.transactions(organizationId, memberId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.transactions({
          organizationId,
          memberId,
          cursor: pageParam,
          limit: MEMBERS_PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(organizationId && memberId),
    ...recorded,
  });
}

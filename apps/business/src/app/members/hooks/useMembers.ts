import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  MembersDetailResponse,
  MembersListResponse,
  MembersPatchInput,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { maskPhone } from '@octap/shared/utils';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath, membersPath } from '@/app/organization/utils';
import { rankMemberHits } from '../domain/search';
import { t } from '@octap/shared/i18n';

export type MemberRow = MembersListResponse['items'][number];
export type Member = MembersDetailResponse;

/** What Core filters the list by. Empty values are left out of the request. */
export interface MemberFilters {
  q: string;
  externalMemberId: string;
  levelId: string;
}

export const PAGE_SIZE = 25;

/** Query keys for an organization's members. Sign-out clears them. */
export const memberKeys = {
  all: (organizationId: string) => ['console', 'organization', organizationId, 'members'] as const,
  list: (organizationId: string, filters: MemberFilters, cursor: string) =>
    [...memberKeys.all(organizationId), 'list', filters, cursor] as const,
  /** Not under `list`: saving a member patches every entry there as a page of rows. */
  stats: (organizationId: string) => [...memberKeys.all(organizationId), 'stats'] as const,
  detail: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'detail', memberId] as const,
  transactions: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'transactions', memberId] as const,
  level: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'level', memberId] as const,
  vouchers: (organizationId: string, memberId: string) =>
    [...memberKeys.all(organizationId), 'vouchers', memberId] as const,
};

/** One page of members. The previous page stays on screen while the next one loads. */
export function useMemberList(filters: MemberFilters, cursor: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: memberKeys.list(organizationId, filters, cursor),
    queryFn: () =>
      unwrap(
        api.console.listMembers({
          organizationId,
          limit: PAGE_SIZE,
          q: filters.q || undefined,
          externalMemberId: filters.externalMemberId || undefined,
          levelId: filters.levelId || undefined,
          cursor: cursor || undefined,
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

const SEARCH_POOL = 25;
const SEARCH_SHOWN = 5;

/**
 * Members whose name, email or phone matches, for the top bar's search: the 5 best, name matches
 * first, from two characters on. Each opens the member's panel; when more matched, a last result
 * opens them all on Members.
 */
export function useMemberSearch(q: string) {
  const { api } = useAuth();
  const { organizationId, slug } = useOrganization();
  const query = q.trim();
  return useQuery({
    queryKey: memberKeys.list(
      organizationId,
      { q: query, externalMemberId: '', levelId: '' },
      'search',
    ),
    enabled: query.length >= 2,
    queryFn: async () => {
      // A page to rank from: Core matches in member order, not by how well each one matches.
      const page = await unwrap(
        api.console.listMembers({ organizationId, limit: SEARCH_POOL, q: query }),
      );
      const hits = rankMemberHits(page.items, query)
        .slice(0, SEARCH_SHOWN)
        .map((member) => ({
          id: member.id,
          title: member.displayName ?? member.email ?? maskPhone(member.phoneNumber) ?? member.id,
          subtitle:
            (member.displayName && (member.email ?? maskPhone(member.phoneNumber))) || undefined,
          type: t('members.useMembers.typeMember'),
          to: memberPath(slug, member.id),
        }));
      // More matched than fit: the Members page lists them all.
      const more = page.items.length > SEARCH_SHOWN || page.nextCursor;
      return more
        ? [
            ...hits,
            {
              id: 'all-members',
              title: t('members.useMembers.allMembersMatchingQuery', {
                query: query,
              }),
              type: t('members.useMembers.typeMembers'),
              to: membersPath(slug, { q: query }),
            },
          ]
        : hits;
    },
    staleTime: 30_000,
  });
}

/** One member with their balance. Loads only while a member is open. */
export function useMember(memberId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: memberKeys.detail(organizationId, memberId ?? ''),
    queryFn: () => unwrap(api.console.detailMembers({ organizationId, memberId: memberId! })),
    enabled: !!memberId,
  });
}

/** How many of a member's latest transactions the balance chart draws from: Core's largest page. */
export const HISTORY_LIMIT = 100;

/**
 * A member's latest transactions, newest first, for the balance chart, in one request.
 * `truncated` says older ones were left out.
 */
export function useMemberHistory(memberId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: memberKeys.transactions(organizationId, memberId ?? ''),
    queryFn: async () => {
      const page = await unwrap(
        api.console.transactions({ organizationId, memberId: memberId!, limit: HISTORY_LIMIT }),
      );
      return { items: page.items, truncated: !!page.nextCursor };
    },
    enabled: !!memberId,
  });
}

/** The vouchers a member has claimed. */
export function useMemberVouchers(memberId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: memberKeys.vouchers(organizationId, memberId ?? ''),
    queryFn: () => unwrap(api.console.vouchers({ organizationId, memberId: memberId! })),
    enabled: !!memberId,
  });
}

/**
 * Saves the Owner's changes to a member: status, external ID and metadata. Core answers only
 * `{ updated }`, so the member and every cached list row are patched with what was sent instead
 * of fetching the lists again.
 */
export function useUpdateMember(member: Member) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: (body: MembersPatchInput) =>
      unwrap(api.console.patch({ organizationId, memberId: member.id, body })),
    onSuccess: (_result, body) => {
      const patch = {
        ...(body.status !== undefined && { status: body.status }),
        ...(body.externalMemberId !== undefined && { externalMemberId: body.externalMemberId }),
        ...(body.metadata !== undefined && { metadata: body.metadata }),
      };
      cache.setQueryData<Member>(memberKeys.detail(organizationId, member.id), (current) =>
        current ? { ...current, ...patch } : current,
      );
      cache.setQueriesData<MembersListResponse>(
        { queryKey: [...memberKeys.all(organizationId), 'list'] },
        (page) =>
          page && {
            ...page,
            items: page.items.map((row) => (row.id === member.id ? { ...row, ...patch } : row)),
          },
      );
      if (body.status !== undefined || body.externalMemberId !== undefined)
        void cache.invalidateQueries({ queryKey: memberKeys.stats(organizationId) });
    },
    onError: (cause) => notify.error(cause, t('members.useMembers.couldNotSaveTheMember')),
  });
}

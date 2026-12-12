import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { planLacksLevels, type MembershipInput } from '../domain/levels';
import { t } from '@octap/shared/i18n';

const HISTORY_PAGE_SIZE = 25;

export const membershipKeys = {
  all: (organizationId: string) =>
    ['console', 'organization', organizationId, 'membership'] as const,
  settings: (organizationId: string) =>
    [...membershipKeys.all(organizationId), 'settings'] as const,
  preview: (organizationId: string, input: MembershipInput | null) =>
    [...membershipKeys.all(organizationId), 'preview', input] as const,
  templates: (organizationId: string) =>
    ['console', 'organization', organizationId, 'membership-templates'] as const,
};

/** The organization's levels and rules. The Owner and a Business Developer both read them. */
export function useMembershipSettings() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: membershipKeys.settings(organizationId),
    queryFn: () => unwrap(api.console.membershipSettings({ organizationId })),
  });
}

/** The four starting points. They never change while the app is open. */
export function useMembershipTemplates(enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: membershipKeys.templates(organizationId),
    queryFn: () => unwrap(api.console.membershipTemplates({ organizationId })),
    staleTime: Infinity,
    enabled,
  });
}

/** How many customers each level would have with these settings. Saves nothing. */
export function useMembershipPreview(input: MembershipInput | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: membershipKeys.preview(organizationId, input),
    queryFn: () => unwrap(api.console.previewMembership({ organizationId, body: input! })),
    enabled: !!input,
    // Customers earn all the time, so a preview is counted again whenever it is shown.
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

/** Replaces the settings. After a refusal, what Core has now is read again. */
export function useSaveMembership() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [memberKeys.all(organizationId)] },
    mutationFn: (body: MembershipInput) =>
      unwrap(api.console.updateMembership({ organizationId, body })),
    onSuccess: (saved) => cache.setQueryData(membershipKeys.settings(organizationId), saved),
    onError: (cause) => {
      // The page shows a plan that lacks levels itself, and keeps showing it.
      if (!planLacksLevels(cause))
        notify.error(cause, t('membership.useMembership.couldNotSaveTheLevels'));
      void cache.invalidateQueries({ queryKey: membershipKeys.settings(organizationId) });
    },
  });
}

/** One customer's level and how far the next one is. */
export function useMemberLevel(memberId: string, enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: memberKeys.level(organizationId, memberId),
    queryFn: () => unwrap(api.console.memberLevel({ organizationId, memberId })),
    enabled,
  });
}

/** Every change of a customer's level, newest first. Loads once `enabled`. */
export function useMemberLevelHistory(memberId: string, enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useInfiniteQuery({
    queryKey: [...memberKeys.level(organizationId, memberId), 'history'],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.console.memberLevelHistory({
          organizationId,
          memberId,
          limit: HISTORY_PAGE_SIZE,
          cursor: pageParam,
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}

/** Sets or clears a customer's level by hand, or hands them back to the rules. Owner only. */
export function useChangeMemberLevel(memberId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const meta = {
    invalidates: [memberKeys.all(organizationId), membershipKeys.all(organizationId)],
  };
  // The dialog shows a plan that lacks levels itself.
  const onError = (cause: unknown) =>
    planLacksLevels(cause) ||
    notify.error(cause, t('membership.useMembership.couldNotChangeTheLevel'));
  const set = useMutation({
    meta,
    mutationFn: (body: { levelId: string | null; reason?: string }) =>
      unwrap(api.console.setMemberLevel({ organizationId, memberId, body })),
    onError,
  });
  const handBack = useMutation({
    meta,
    mutationFn: () => unwrap(api.console.removeManualLevel({ organizationId, memberId })),
    onError,
  });
  return { set, handBack };
}

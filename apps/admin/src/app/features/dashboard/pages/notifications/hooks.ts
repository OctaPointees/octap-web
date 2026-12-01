import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { Notification, OpenItem } from '@octap/shared/notifications';

/** The platform has no event stream: the summary is read again this often while the tab shows. */
const POLL_MS = 45_000;
const PAGE_SIZE = 30;

export const platformNotificationKeys = {
  all: ['platform', 'notifications'] as const,
  summary: () => [...platformNotificationKeys.all, 'summary'] as const,
  feed: (organizationId: string | undefined, earlier: boolean) =>
    [...platformNotificationKeys.all, 'feed', organizationId ?? 'all', earlier] as const,
  openItems: (organizationId: string | undefined) =>
    [...platformNotificationKeys.all, 'open-items', organizationId ?? 'all'] as const,
};

/**
 * Unread count, open items and the organizations they belong to. Polled while the tab is visible
 * (React Query pauses the interval when it is hidden), and read again on focus.
 */
export function usePlatformNotificationSummary() {
  const { api } = useAuth();
  return useQuery({
    queryKey: platformNotificationKeys.summary(),
    queryFn: () => unwrap(api.platform.summary()),
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
}

/** The platform's feed, newest first, for every organization or one. */
export function usePlatformNotificationFeed(
  organizationId: string | undefined,
  earlier = false,
  enabled = true,
) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: platformNotificationKeys.feed(organizationId, earlier),
    enabled,
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam }) => {
      const page = await unwrap(
        api.platform.listNotifications({
          organizationId,
          beforeSequence: pageParam,
          limit: PAGE_SIZE,
          earlier: earlier || undefined,
        }),
      );
      return { ...page, items: page.items as Notification[] };
    },
    getNextPageParam: (last) => last.nextBeforeSequence ?? undefined,
    refetchInterval: earlier ? false : POLL_MS,
  });
}

/** Open items, grouped by organization, the busiest first. */
export function usePlatformOpenItems(organizationId: string | undefined) {
  const { api } = useAuth();
  return useQuery({
    queryKey: platformNotificationKeys.openItems(organizationId),
    queryFn: async () => {
      const list = await unwrap(api.platform.openItems({ organizationId }));
      // The generated type loses the union's `kind`; the contracts' type keeps it.
      return list.groups.map((group) => ({
        ...group,
        items: group.items as unknown as OpenItem[],
      }));
    },
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
}

/** Marks the platform feed read up to `upToSequence`, for this admin. */
export function useMarkPlatformNotificationsRead() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (upToSequence: number) => unwrap(api.platform.markRead({ upToSequence })),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: platformNotificationKeys.summary() }),
  });
}

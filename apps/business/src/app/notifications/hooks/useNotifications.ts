import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { Notification, OpenItem } from '@octap/shared/notifications';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

/** How many notifications a page of the feed asks for. */
const PAGE_SIZE = 30;

export const notificationKeys = {
  all: (organizationId: string) =>
    ['console', 'organization', organizationId, 'notifications'] as const,
  summary: (organizationId: string) =>
    [...notificationKeys.all(organizationId), 'summary'] as const,
  /** The main view, or (`earlier`) what happened before this person's first look. */
  feed: (organizationId: string, earlier: boolean) =>
    [...notificationKeys.all(organizationId), 'feed', earlier] as const,
  openItems: (organizationId: string) =>
    [...notificationKeys.all(organizationId), 'open-items'] as const,
};

/** The bell: unread count and open items. Read again on focus, and on live events. */
export function useNotificationSummary() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: notificationKeys.summary(organizationId),
    queryFn: () => unwrap(api.console.summaryNotifications({ organizationId })),
    refetchOnWindowFocus: true,
  });
}

/** The feed, newest first, a page at a time. */
export function useNotificationFeed(earlier = false, enabled = true) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useInfiniteQuery({
    queryKey: notificationKeys.feed(organizationId, earlier),
    enabled,
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam }) => {
      const page = await unwrap(
        api.console.listNotifications({
          organizationId,
          beforeSequence: pageParam,
          limit: PAGE_SIZE,
          earlier: earlier || undefined,
        }),
      );
      // The contracts' type; the generated one is the same shape.
      return { ...page, items: page.items as Notification[] };
    },
    getNextPageParam: (last) => last.nextBeforeSequence ?? undefined,
  });
}

/** What is still waiting for someone, oldest first. */
export function useOpenItems() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: notificationKeys.openItems(organizationId),
    queryFn: async () => {
      const list = await unwrap(api.console.openItems({ organizationId }));
      // The generated type loses the union's `kind`; the contracts' type keeps it.
      return list.items as unknown as OpenItem[];
    },
    refetchOnWindowFocus: true,
  });
}

/**
 * Marks everything up to `upToSequence` read, for this person. The mark only moves forward, so
 * the bell's dot goes; the open items stay until they are resolved.
 */
export function useMarkNotificationsRead() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (upToSequence: number) =>
      unwrap(api.console.markRead({ organizationId, body: { upToSequence } })),
    onSuccess: () =>
      void cache.invalidateQueries({ queryKey: notificationKeys.summary(organizationId) }),
  });
}

/** "Mark all as read", on the page and in the bell: everything up to the newest shown. */
export function useMarkAllRead() {
  const summary = useNotificationSummary();
  const feed = useNotificationFeed();
  const { mutate: markRead, isPending } = useMarkNotificationsRead();
  const newest = feed.data?.pages[0]?.items[0]?.sequence;
  const unread = summary.data?.unread ?? 0;
  return {
    unread,
    canMark: unread > 0 && newest !== undefined && !isPending,
    markAll: () => newest !== undefined && markRead(newest),
  };
}

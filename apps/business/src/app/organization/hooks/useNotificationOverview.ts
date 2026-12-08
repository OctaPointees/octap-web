import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { Notification } from '@octap/shared/notifications';

/** How many notifications a page of the merged feed asks for. */
const PAGE_SIZE = 30;

/** What the merged feed reads: some organizations, and platform announcements or not. */
export interface NotificationSources {
  organizationIds: string[];
  announcements: boolean;
}

export const overviewKeys = {
  all: ['console', 'notifications', 'overview'] as const,
  summary: () => [...overviewKeys.all, 'summary'] as const,
  feed: (sources: NotificationSources) =>
    [
      ...overviewKeys.all,
      'feed',
      [...sources.organizationIds].sort().join(','),
      sources.announcements,
    ] as const,
};

/**
 * Unread counts across your organizations, for the organization list: per organization
 * (announcements left out) and for platform announcements, each counted once.
 */
export function useNotificationOverview() {
  const { api, identity } = useAuth();
  return useQuery({
    queryKey: overviewKeys.summary(),
    queryFn: () => unwrap(api.console.summaryNotificationsOverview()),
    enabled: !!identity,
    refetchOnWindowFocus: true,
  });
}

/** One feed of the picked sources, newest first, a page at a time. Off while nothing is picked. */
export function useNotificationsAcross(sources: NotificationSources) {
  const { api, identity } = useAuth();
  const picked = sources.organizationIds.length > 0 || sources.announcements;
  return useInfiniteQuery({
    queryKey: overviewKeys.feed(sources),
    enabled: !!identity && picked,
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam }) => {
      const page = await unwrap(
        api.console.listNotificationsOverview({
          organizationIds: sources.organizationIds.join(',') || undefined,
          announcements: sources.announcements || undefined,
          beforeSequence: pageParam,
          limit: PAGE_SIZE,
        }),
      );
      // The contracts' type; the generated one is the same shape.
      return { ...page, items: page.items as Notification[] };
    },
    getNextPageParam: (last) => last.nextBeforeSequence ?? undefined,
    refetchOnWindowFocus: true,
  });
}

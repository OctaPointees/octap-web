import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { announcementRequest, type AnnouncementDraft } from '@octap/shared/notifications';
import { t } from '@octap/shared/i18n';

const PAGE_SIZE = 20;

export const announcementKeys = {
  all: ['platform', 'announcements'] as const,
  sent: () => [...announcementKeys.all, 'sent'] as const,
  organizations: () => [...announcementKeys.all, 'active-organizations'] as const,
};

/** What was sent, newest first, a page at a time (OCT-396). */
export function useSentAnnouncements() {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: announcementKeys.sent(),
    queryFn: ({ pageParam }) =>
      unwrap(api.platform.listAnnouncements({ limit: PAGE_SIZE, cursor: pageParam })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

/** Every active organization, to pick who an announcement goes to. */
export function useActiveOrganizations(enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: announcementKeys.organizations(),
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const items: { id: string; name: string; slug: string }[] = [];
      let cursor: string | undefined;
      do {
        const page = await unwrap(
          api.platform.listOrganizations({ status: 'ACTIVE', limit: 100, cursor }),
        );
        items.push(...page.items.map((o) => ({ id: o.id, name: o.name, slug: o.slug })));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      return items.sort((a, b) => a.name.localeCompare(b.name));
    },
  });
}

/** Sends an announcement. There is no undo: Core keeps every one it sent. */
export function useSendAnnouncement() {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (draft: AnnouncementDraft) =>
      unwrap(api.platform.sendAnnouncement(announcementRequest(draft))),
    onSuccess: (sent) => {
      void cache.invalidateQueries({ queryKey: announcementKeys.sent() });
      notify.success(
        sent.targetCount === 1
          ? t('notifications.hooks.announcementSentTo1Organization')
          : t('notifications.hooks.announcementSentToTargetcountOrganizatio', {
              targetCount: sent.targetCount,
            }),
      );
    },
    onError: (cause) => notify.error(cause, t('notifications.hooks.theAnnouncementWasNotSent')),
  });
}

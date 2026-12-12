import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { liveEffectOf, titleOf, toastKeyOf, type Notification } from '@octap/shared/notifications';
import type { OrganizationStreamEvent } from '@/app/live/events';
import { notificationKeys } from './useNotifications';
import { t } from '@octap/shared/i18n';

/** How many of the newest notifications are read to find the one an event made. */
const LOOKUP_SIZE = 10;
/** Toast keys remembered, so a long session doesn't grow the set without end. */
const MAX_KEYS = 200;
/** Events older than this, replayed after the tab was hidden, update the bell without a toast. */
const TOAST_WITHIN_MS = 2 * 60_000;

/**
 * What a live event does to notifications (OCT-395), from `NOTIFICATION_RULES`:
 *
 * - One that may notify refreshes the bell and the Inbox, and shows a toast. The toast's words come
 *   from the feed itself, read again, so Core still decides who gets what: an event a Business
 *   Developer doesn't get never reaches their feed, and so never toasts. A grouped type (earn
 *   failures) toasts once per group bucket.
 * - One that `resolves` open items reads them again. A toast never stands in for an open item.
 *
 * Returns a function for the stream to call. It changes only with the organization (the client
 * and cache are fixed for a sign-in), so it doesn't reopen the stream.
 */
export function useNotificationLive(organizationId: string) {
  const { api } = useAuth();
  const cache = useQueryClient();
  const toasted = useRef(new Set<string>());

  return useCallback(
    async (event: OrganizationStreamEvent) => {
      const effect = liveEffectOf(event.type);
      if (!effect) return;
      if (effect.resolves.length)
        void cache.invalidateQueries({ queryKey: notificationKeys.openItems(organizationId) });
      if (!effect.notifies) return;
      void cache.invalidateQueries({ queryKey: notificationKeys.summary(organizationId) });
      void cache.invalidateQueries({ queryKey: notificationKeys.feed(organizationId, false) });

      if (Date.now() - new Date(event.occurredAt).getTime() > TOAST_WITHIN_MS) return;
      const key = toastKeyOf(event.type, event.occurredAt);
      if (key) {
        // Taken before the lookup, so a burst arriving together still toasts once.
        if (toasted.current.has(key)) return;
        if (toasted.current.size >= MAX_KEYS) toasted.current.clear();
        toasted.current.add(key);
      }
      try {
        const page = await unwrap(
          api.console.listNotifications({ organizationId, limit: LOOKUP_SIZE }),
        );
        // A group's `id` is its latest event's: this event, or a later one of the same bucket.
        const notification = (page.items as Notification[]).find(
          (item) =>
            item.id === event.id || (key !== null && toastKeyOf(item.type, item.lastAt) === key),
        );
        const title = notification && titleOf(notification);
        if (!notification || !title) {
          if (key) toasted.current.delete(key);
          return;
        }
        const show = notification.severity === 'INFO' ? notify.info : notify.warning;
        show(
          title,
          notification.severity === 'ACTION'
            ? t('notifications.useNotificationLive.needsYourAction')
            : undefined,
        );
      } catch {
        // The bell and the Inbox still refresh; only the toast is lost.
      }
    },
    [api, cache, organizationId],
  );
}

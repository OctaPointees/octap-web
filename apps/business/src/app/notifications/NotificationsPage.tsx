import { useEffect, useRef, useState } from 'react';
import { Checks } from 'phosphor-react';
import { useSearchParams } from 'react-router';
import {
  AnnouncementPanel,
  announcementOf,
  categoriesFor,
  NO_FILTER,
  NotificationFilters,
  NotificationList,
  NotificationsEmpty,
  NotificationsLayout,
  OpenItemList,
  visibleNotifications,
  type Notification,
  type NotificationFilter,
  useNow,
  type NotificationsTab,
} from '@octap/shared/notifications';
import { ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { notificationHref, openItemHref } from './links';
import {
  useMarkNotificationsRead,
  useNotificationFeed,
  useNotificationSummary,
  useOpenItems,
} from './hooks/useNotifications';

/**
 * The organization's notifications (OCT-395, on Core's OCT-30): the Inbox, what happened, and
 * Needs action, what is still waiting for someone. Opening the Inbox marks what it shows as read.
 */
export default function NotificationsPage() {
  const { slug, owner } = useOrganization();
  const [params, setParams] = useSearchParams();
  const tab: NotificationsTab = params.get('tab') === 'action' ? 'action' : 'inbox';
  const setTab = (next: NotificationsTab) =>
    setParams(
      (current) => {
        if (next === 'action') current.set('tab', 'action');
        else current.delete('tab');
        return current;
      },
      { replace: true },
    );
  const [filter, setFilter] = useState<NotificationFilter>(NO_FILTER);

  const summary = useNotificationSummary();
  const openItems = useOpenItems();
  const openCount = summary.data?.openItems.total ?? openItems.data?.length ?? 0;
  const now = useNow();

  return (
    <>
      <PageHeader
        title="Notifications"
        description="What happened in this organization, and what is still waiting for someone."
      />
      <NotificationsLayout
        tab={tab}
        onTab={setTab}
        openCount={openCount}
        filters={
          <NotificationFilters
            filter={filter}
            onChange={setFilter}
            categories={categoriesFor(owner ? 'owner' : 'developer')}
          />
        }
        toolbar={tab === 'inbox' ? <InboxToolbar /> : <NeedsActionToolbar count={openCount} />}
      >
        {tab === 'inbox' ? (
          <Inbox filter={filter} slug={slug} now={now} />
        ) : openItems.isPending ? (
          <Loader />
        ) : openItems.isError ? (
          <ErrorState error={openItems.error} onRetry={() => void openItems.refetch()} />
        ) : openItems.data.length ? (
          <OpenItemList
            items={openItems.data}
            hrefOf={(item) => openItemHref(slug, item)}
            now={now}
          />
        ) : (
          <NotificationsEmpty>Nothing is waiting for you.</NotificationsEmpty>
        )}
      </NotificationsLayout>
    </>
  );
}

/** "Mark all as read": the same as opening the Inbox, for what arrived while it was open. */
function InboxToolbar() {
  const summary = useNotificationSummary();
  const feed = useNotificationFeed();
  const { mutate: markRead, isPending } = useMarkNotificationsRead();
  const newest = feed.data?.pages[0]?.items[0]?.sequence;
  const unread = summary.data?.unread ?? 0;
  return (
    <>
      <span className="flex-1 text-sm text-base-content/60">
        {unread ? `${unread >= 100 ? '99+' : unread} unread` : 'All caught up'}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={!unread || newest === undefined || isPending}
        onClick={() => newest !== undefined && markRead(newest)}
      >
        <Checks size={16} /> Mark all as read
      </button>
    </>
  );
}

function NeedsActionToolbar({ count }: { count: number }) {
  return (
    <span className="text-sm text-base-content/60">
      {count ? `${count} waiting, oldest first` : 'Nothing waiting'} · each leaves once it's
      resolved
    </span>
  );
}

function Inbox({ filter, slug, now }: { filter: NotificationFilter; slug: string; now: number }) {
  const summary = useNotificationSummary();
  const feed = useNotificationFeed();
  const [showEarlier, setShowEarlier] = useState(false);
  const earlier = useNotificationFeed(true, showEarlier);
  const { mutate: markRead } = useMarkNotificationsRead();
  // An announcement has no screen of its own: its row opens it here.
  const [opened, setOpened] = useState<Notification | null>(null);
  const onOpen = (n: Notification) => announcementOf(n) && setOpened(n);

  const newest = feed.data?.pages[0]?.items[0]?.sequence;
  const lastRead = summary.data?.lastReadSequence;
  // Opening the Inbox marks what it shows as read, once per newest notification shown.
  const marked = useRef(0);
  useEffect(() => {
    if (newest === undefined || lastRead === undefined) return;
    if (newest <= Math.max(marked.current, lastRead)) return;
    marked.current = newest;
    markRead(newest);
  }, [newest, lastRead, markRead]);

  if (feed.isPending) return <Loader />;
  if (feed.isError) return <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />;

  const all = feed.data.pages.flatMap((page) => page.items);
  const items = visibleNotifications(all, filter);
  const hasEarlier = feed.data.pages[0]?.hasEarlier ?? false;
  const filtered = filter.severities.length > 0 || filter.categories.length > 0;
  const earlierItems = visibleNotifications(
    earlier.data?.pages.flatMap((page) => page.items) ?? [],
    filter,
  );
  const hrefOf = (n: (typeof all)[number]) => notificationHref(slug, n);

  return (
    <>
      {items.length ? (
        <NotificationList items={items} hrefOf={hrefOf} onOpen={onOpen} now={now} />
      ) : (
        <NotificationsEmpty>
          {filtered
            ? 'No notifications match these filters.'
            : hasEarlier
              ? 'Nothing new since you joined.'
              : "You're all caught up."}
        </NotificationsEmpty>
      )}
      {feed.hasNextPage && (
        <LoadMore loading={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()} />
      )}

      {hasEarlier && !feed.hasNextPage && (
        <>
          {showEarlier ? (
            <>
              <div className="divider my-0 px-4 text-xs text-base-content/60">
                Before you joined
              </div>
              {earlier.isPending ? (
                <Loader />
              ) : earlier.isError ? (
                <ErrorState error={earlier.error} onRetry={() => void earlier.refetch()} />
              ) : earlierItems.length ? (
                <NotificationList items={earlierItems} hrefOf={hrefOf} onOpen={onOpen} now={now} />
              ) : (
                <NotificationsEmpty>
                  No earlier notifications match these filters.
                </NotificationsEmpty>
              )}
              {earlier.hasNextPage && (
                <LoadMore
                  loading={earlier.isFetchingNextPage}
                  onClick={() => void earlier.fetchNextPage()}
                />
              )}
            </>
          ) : (
            <div className="border-t border-base-300 px-4 py-3 text-center">
              <button
                type="button"
                className="btn btn-link btn-sm"
                onClick={() => setShowEarlier(true)}
              >
                Show earlier notifications
              </button>
            </div>
          )}
        </>
      )}
      <AnnouncementPanel notification={opened} onClose={() => setOpened(null)} />
    </>
  );
}

function LoadMore({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="border-t border-base-300 px-4 py-3 text-center">
      <button type="button" className="btn btn-ghost btn-sm" disabled={loading} onClick={onClick}>
        {loading ? 'Loading…' : 'Load more'}
      </button>
    </div>
  );
}

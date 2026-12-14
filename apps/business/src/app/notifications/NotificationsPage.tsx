import { useEffect, useRef, useState } from 'react';
import { Checks } from 'phosphor-react';
import { useSearchParams } from 'react-router';
import {
  AnnouncementPanel,
  announcementOf,
  categoriesFor,
  CATEGORIES,
  categoryCounts,
  severityCounts,
  SEVERITIES,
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
import { Button } from '@octap/shared/components';
import { ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { notificationHref, openItemHref } from './links';
import { TraceButton } from '@/app/trace/components/TraceButton';
import { traceKeyOfEvent } from '@/app/trace/domain/trace';
import {
  useMarkAllRead,
  useMarkNotificationsRead,
  useNotificationFeed,
  useNotificationSummary,
  useOpenItems,
} from './hooks/useNotifications';
import { t } from '@octap/shared/i18n';
import { fmtNumber } from '@/utils/format';
import { countOf } from '@/utils/count';

/** The values of a comma-separated search param that `known` lists. */
const listParam = <T extends string>(value: string | null, known: { value: T }[]): T[] =>
  (value ?? '').split(',').filter((part): part is T => known.some((k) => k.value === part));

/**
 * The organization's notifications: the Inbox, what happened, and Needs action, what is still
 * waiting for someone. Opening the Inbox marks what it shows as read. The tab and the filters sit
 * in the address, so Back from a notification returns to them.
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
  const filter: NotificationFilter = {
    severities: listParam(params.get('severity'), SEVERITIES),
    categories: listParam(params.get('category'), CATEGORIES),
  };
  const setFilter = (next: NotificationFilter) =>
    setParams(
      (current) => {
        const write = (key: string, values: string[]) =>
          values.length ? current.set(key, values.join(',')) : current.delete(key);
        write('severity', next.severities);
        write('category', next.categories);
        return current;
      },
      { replace: true },
    );

  const summary = useNotificationSummary();
  const openItems = useOpenItems();
  const openCount = summary.data?.openItems.total ?? openItems.data?.length ?? 0;
  const feed = useNotificationFeed();
  const loaded = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const { unread, canMark, markAll } = useMarkAllRead();
  const now = useNow();

  return (
    <>
      <PageHeader
        title={t('notifications.notificationsPage.notifications')}
        description={t('notifications.notificationsPage.whatHappenedInThisOrganizationAnd')}
        actions={
          <Button className="border-base-300 bg-base-100" disabled={!canMark} onClick={markAll}>
            <Checks size={16} className="mr-2" aria-hidden />{' '}
            {t('notifications.notificationsPage.markAllAsRead')}
          </Button>
        }
      />
      <NotificationsLayout
        tab={tab}
        onTab={setTab}
        unreadCount={unread}
        openCount={openCount}
        filters={
          <NotificationFilters
            filter={filter}
            onChange={setFilter}
            categories={categoriesFor(owner ? 'owner' : 'developer')}
            counts={categoryCounts(loaded)}
            severityCounts={severityCounts(loaded)}
          />
        }
        toolbar={
          <PanelHeader
            openCount={openCount}
            shown={tab === 'inbox' ? visibleNotifications(loaded, filter).length : openCount}
            tab={tab}
          />
        }
      >
        {tab === 'inbox' ? (
          <Inbox filter={filter} slug={slug} now={now} />
        ) : openItems.isPending ? (
          <Loader block />
        ) : openItems.isError ? (
          <ErrorState error={openItems.error} onRetry={() => void openItems.refetch()} />
        ) : openItems.data.length ? (
          <OpenItemList
            items={openItems.data}
            hrefOf={(item) => openItemHref(slug, item)}
            now={now}
          />
        ) : (
          <NotificationsEmpty>
            {t('notifications.notificationsPage.nothingIsWaitingForYou')}
          </NotificationsEmpty>
        )}
      </NotificationsLayout>
    </>
  );
}

/** The panel's header: what needs action, and how many the list holds. */
function PanelHeader({
  openCount,
  shown,
  tab,
}: {
  openCount: number;
  shown: number;
  tab: NotificationsTab;
}) {
  return (
    <>
      <span className="flex flex-1 items-center gap-2.5 font-semibold">
        <span
          aria-hidden
          className={
            openCount ? 'size-2 rounded-full bg-warning' : 'size-2 rounded-full bg-success'
          }
        />
        {openCount
          ? t('notifications.notificationsPage.itemsNeedAction', {
              count: openCount,
              n: fmtNumber(openCount),
            })
          : t('notifications.notificationsPage.nothingNeedsAction')}
      </span>
      <span className="text-sm text-base-content/60">
        {tab === 'inbox'
          ? countOf(shown, 'notification')
          : t('notifications.notificationsPage.oldestFirstEachLeavesOnceResolved')}
      </span>
    </>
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
  // One transaction or member's voucher the notice is about: its trace, as on every fact.
  const traceOf = (n: (typeof all)[number]) => {
    const key = n.count === 1 ? traceKeyOfEvent(n.data) : null;
    return key && <TraceButton traceKey={key} />;
  };

  return (
    <>
      {items.length ? (
        <NotificationList
          items={items}
          hrefOf={hrefOf}
          onOpen={onOpen}
          now={now}
          actionOf={traceOf}
        />
      ) : (
        <NotificationsEmpty>
          {filtered
            ? t('notifications.notificationsPage.noNotificationsMatchTheseFilters')
            : hasEarlier
              ? t('notifications.notificationsPage.nothingNewSinceYouJoined')
              : t('notifications.notificationsPage.youreAllCaughtUp')}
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
                {t('notifications.notificationsPage.beforeYouJoined')}
              </div>
              {earlier.isPending ? (
                <Loader block />
              ) : earlier.isError ? (
                <ErrorState error={earlier.error} onRetry={() => void earlier.refetch()} />
              ) : earlierItems.length ? (
                <NotificationList items={earlierItems} hrefOf={hrefOf} onOpen={onOpen} now={now} />
              ) : (
                <NotificationsEmpty>
                  {t('notifications.notificationsPage.noEarlierNotificationsMatchTheseFilters')}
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
                {t('notifications.notificationsPage.showEarlierNotifications')}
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
        {loading
          ? t('notifications.notificationsPage.loading')
          : t('notifications.notificationsPage.loadMore')}
      </button>
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import { Popover } from '@base-ui/react/popover';
import { Tabs } from '@base-ui/react/tabs';
import { ArrowRight, Checks } from 'phosphor-react';
import {
  AnnouncementPanel,
  announcementOf,
  badgeCount,
  bellLabel,
  NotificationBellIcon,
  NotificationPreviewList,
  NotificationsEmpty,
  OpenItemPreviewList,
  useNow,
  visibleNotifications,
  type Notification,
  type NotificationsTab,
} from '@octap/shared/notifications';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  useMarkAllRead,
  useNotificationFeed,
  useNotificationSummary,
  useOpenItems,
} from '@/app/notifications/hooks/useNotifications';
import { notificationHref, notificationsPath, openItemHref } from '@/app/notifications/links';
import { t } from '@octap/shared/i18n';

/** How many the bell shows before "View all notifications". */
const PREVIEW_SIZE = 5;

/**
 * The bell in the top bar: a dot for unread, a number for open items. It opens the newest few and
 * what needs action; the page has the rest.
 */
export function NotificationBell() {
  const summary = useNotificationSummary();
  const unread = summary.data?.unread ?? 0;
  const openItems = summary.data?.openItems.total ?? 0;
  const [open, setOpen] = useState(false);
  // An announcement has no screen of its own: its row opens it in a dialog.
  const [opened, setOpened] = useState<Notification | null>(null);
  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label={bellLabel(unread, openItems)}
          className="btn btn-ghost btn-square btn-sm"
        >
          <NotificationBellIcon unread={unread} openItems={openItems} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-40">
            <Popover.Popup className="flex max-h-[min(36rem,calc(100dvh-5rem))] w-[min(28rem,calc(100vw-1rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-xl outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
              <BellPanel
                onClose={() => setOpen(false)}
                onAnnouncement={(n) => {
                  setOpen(false);
                  setOpened(n);
                }}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <AnnouncementPanel notification={opened} onClose={() => setOpened(null)} />
    </>
  );
}

function BellPanel({
  onClose,
  onAnnouncement,
}: {
  onClose: () => void;
  onAnnouncement: (notification: Notification) => void;
}) {
  const { slug } = useOrganization();
  const [tab, setTab] = useState<NotificationsTab>('inbox');
  const summary = useNotificationSummary();
  const feed = useNotificationFeed();
  const openItems = useOpenItems();
  const { unread, canMark, markAll } = useMarkAllRead();
  const now = useNow();

  const all = visibleNotifications(feed.data?.pages.flatMap((page) => page.items) ?? []);
  const openCount = summary.data?.openItems.total ?? openItems.data?.length ?? 0;
  const onOpen = (n: Notification) => (announcementOf(n) ? onAnnouncement(n) : onClose());

  return (
    <>
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <Popover.Title className="text-lg font-bold">
          {t('components.notificationBell.notifications')}
        </Popover.Title>
        {unread > 0 && (
          <span className="badge badge-soft badge-warning badge-sm border-warning/30 font-semibold">
            {t('components.notificationBell.unreadUnread', {
              unread: badgeCount(unread),
            })}
          </span>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm ml-auto font-medium"
          disabled={!canMark}
          onClick={markAll}
        >
          <Checks size={16} className="mr-1" aria-hidden />{' '}
          {t('components.notificationBell.markAllRead')}
        </button>
      </header>

      <Tabs.Root
        value={tab}
        // The cast: the only tabs are the two NotificationsTab values.
        onValueChange={(value) => setTab(value as NotificationsTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <Tabs.List
          className="relative flex gap-6 border-y border-base-300 bg-base-200 px-5"
          aria-label={t('components.notificationBell.notifications')}
        >
          <Tabs.Tab value="inbox" className={tabClass}>
            {t('components.notificationBell.all')}{' '}
            {feed.data && <span className="text-sm">({all.length})</span>}
          </Tabs.Tab>
          <Tabs.Tab value="action" className={tabClass}>
            {t('components.notificationBell.needsAction')}
            {openCount > 0 && <span className="text-sm text-warning">{badgeCount(openCount)}</span>}
          </Tabs.Tab>
          <Tabs.Indicator className="absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-primary transition-[translate,width] duration-(--motion-base) ease-move" />
        </Tabs.List>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Tabs.Panel value="inbox">
            {feed.isPending ? (
              <Loader />
            ) : feed.isError ? (
              <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />
            ) : all.length ? (
              <NotificationPreviewList
                items={all.slice(0, PREVIEW_SIZE)}
                hrefOf={(n) => notificationHref(slug, n)}
                onOpen={onOpen}
                now={now}
              />
            ) : (
              <NotificationsEmpty>
                {t('components.notificationBell.youreAllCaughtUp')}
              </NotificationsEmpty>
            )}
          </Tabs.Panel>
          <Tabs.Panel value="action">
            {openItems.isPending ? (
              <Loader />
            ) : openItems.isError ? (
              <ErrorState error={openItems.error} onRetry={() => void openItems.refetch()} />
            ) : openItems.data.length ? (
              <OpenItemPreviewList
                items={openItems.data.slice(0, PREVIEW_SIZE)}
                hrefOf={(item) => openItemHref(slug, item)}
                onOpen={onClose}
                now={now}
              />
            ) : (
              <NotificationsEmpty>
                {t('components.notificationBell.nothingIsWaitingForYou')}
              </NotificationsEmpty>
            )}
          </Tabs.Panel>
        </div>
      </Tabs.Root>

      <Link
        to={notificationsPath(slug, tab === 'action' ? 'action' : undefined)}
        onClick={onClose}
        className="group flex items-center justify-center gap-2 border-t border-base-300 bg-base-200 px-5 py-3.5 font-semibold text-primary hover:bg-base-300/60"
      >
        {t('components.notificationBell.viewAllNotifications')}
        <ArrowRight
          size={16}
          className="transition-transform duration-(--motion-fast) ease-enter group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>
    </>
  );
}

const tabClass =
  'flex cursor-pointer items-center gap-1.5 py-3 text-base outline-none text-base-content/70 hover:text-base-content focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset data-active:font-semibold data-active:text-primary';

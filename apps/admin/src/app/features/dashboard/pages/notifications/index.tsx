import { useEffect, useRef, useState } from 'react';
import { PageHeading } from '@octap/shared/frame';
import { Buildings, Checks } from 'phosphor-react';
import { useSearchParams } from 'react-router';
import {
  badgeCount,
  categoriesFor,
  NO_FILTER,
  NotificationFilters,
  NotificationList,
  NotificationsEmpty,
  NotificationsLayout,
  OpenItemList,
  SidebarSection,
  useNow,
  visibleNotifications,
  type Notification,
  type NotificationFilter,
  type NotificationsTab,
  type OpenItem,
} from '@octap/shared/notifications';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { AnnouncementList, AnnouncementsToolbar } from './announcements/AnnouncementsSection';
import { requestsPath } from '../requests/queue';
import {
  useMarkPlatformNotificationsRead,
  usePlatformNotificationFeed,
  usePlatformNotificationSummary,
  usePlatformOpenItems,
} from './hooks';
import { t } from '@octap/shared/i18n';

/** Which organizations the page shows: all, one, or transfers that named none. */
type Scope = { kind: 'all' } | { kind: 'organization'; id: string } | { kind: 'unassigned' };

const UNASSIGNED = 'unassigned';

/** The screen that resolves an open item in this portal. */
function openItemHref(item: OpenItem): string | null {
  switch (item.kind) {
    case 'organizationApplication':
    case 'changeRequest':
      return requestsPath({ id: item.id });
    case 'paymentTransfer':
      return `/billing/transfers/${encodeURIComponent(item.id)}`;
    default:
      // Core's identity items, newer than this app's @octap/contracts.
      return (item.kind as string).startsWith('identity') ? '/onboarding#identity-access' : null;
  }
}

const notificationHref = (n: Notification) => `/partners/${n.organizationId}`;

/**
 * The platform's notifications (OCT-395, on Core's OCT-30): what happened across organizations
 * that OctaP should know about, and what is waiting for a System Admin (applications, change
 * requests, transfers to settle). No event stream here: it polls while the tab is visible.
 */
export function NotificationsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: NotificationsTab =
    requested === 'action' || requested === 'announcements' ? requested : 'inbox';
  const org = params.get('org');
  const scope: Scope = !org
    ? { kind: 'all' }
    : org === UNASSIGNED
      ? { kind: 'unassigned' }
      : { kind: 'organization', id: org };
  const update = (key: string, value: string | null) =>
    setParams(
      (current) => {
        if (value) current.set(key, value);
        else current.delete(key);
        return current;
      },
      { replace: true },
    );
  const [filter, setFilter] = useState<NotificationFilter>(NO_FILTER);
  const now = useNow();

  const summary = usePlatformNotificationSummary();
  const organizationId = scope.kind === 'organization' ? scope.id : undefined;
  const openItems = usePlatformOpenItems(organizationId);
  const groups = (openItems.data ?? []).filter(
    (group) => scope.kind !== 'unassigned' || group.organizationId === null,
  );
  const items = groups.flatMap((group) => group.items);
  const names = new Map<string, string>();
  for (const o of summary.data?.organizations ?? [])
    if (o.organizationId && o.organizationName) names.set(o.organizationId, o.organizationName);
  for (const g of openItems.data ?? [])
    if (g.organizationId && g.organizationName) names.set(g.organizationId, g.organizationName);
  const nameOf = (id: string | null) =>
    id
      ? (names.get(id) ??
        t('notifications.notifications.organizationValue', {
          value: id.slice(0, 8),
        }))
      : t('notifications.notifications.unassigned');

  const openCount =
    scope.kind === 'all' ? (summary.data?.openItems.total ?? items.length) : items.length;

  return (
    <div className="flex flex-col gap-3">
      <PageHeading
        title={t('notifications.notifications.notifications')}
        description={t('notifications.notifications.whatHappenedAcrossOrganizationsAndWhat')}
      />
      <NotificationsLayout
        tab={tab}
        onTab={(next) => update('tab', next === 'inbox' ? null : next)}
        openCount={openCount}
        announcements
        filters={
          // Severity, category and organization narrow notifications, not announcements.
          tab === 'announcements' ? null : (
            <NotificationFilters
              filter={filter}
              onChange={setFilter}
              categories={categoriesFor('platform')}
            />
          )
        }
        sidebar={
          tab === 'announcements' ? null : (
            <SidebarSection title={t('notifications.notifications.organizations')}>
              <ScopeButton active={scope.kind === 'all'} onClick={() => update('org', null)}>
                <span className="flex-1">{t('notifications.notifications.allOrganizations')}</span>
                {summary.data && <Count value={summary.data.openItems.total} />}
              </ScopeButton>
              {(summary.data?.organizations ?? []).map((o) => {
                const value = o.organizationId ?? UNASSIGNED;
                return (
                  <ScopeButton
                    key={value}
                    active={org === value}
                    onClick={() => update('org', value)}
                  >
                    <Buildings size={16} className="shrink-0 opacity-70" />
                    <span className="flex-1 truncate">
                      {o.organizationId
                        ? (o.organizationName ?? nameOf(o.organizationId))
                        : t('notifications.notifications.unassigned')}
                    </span>
                    <Count value={o.openItems} />
                  </ScopeButton>
                );
              })}
            </SidebarSection>
          )
        }
        toolbar={
          tab === 'announcements' ? (
            <AnnouncementsToolbar />
          ) : tab === 'inbox' ? (
            <InboxToolbar canMark={scope.kind === 'all'} />
          ) : (
            <span className="text-sm text-base-content/60">
              {openCount
                ? t('notifications.notifications.nWaitingDot', { n: openCount })
                : t('notifications.notifications.nothingWaiting2')}{' '}
              {t('notifications.notifications.eachLeavesOnceItsResolved2')}
            </span>
          )
        }
      >
        {tab === 'announcements' ? (
          <AnnouncementList />
        ) : tab === 'inbox' ? (
          scope.kind === 'unassigned' ? (
            <NotificationsEmpty>
              {t('notifications.notifications.notificationsAlwaysBelongToAnOrganizatio')}
            </NotificationsEmpty>
          ) : (
            <Inbox
              organizationId={organizationId}
              filter={filter}
              now={now}
              describe={(n) => nameOf(n.organizationId)}
            />
          )
        ) : openItems.isPending ? (
          <Loading />
        ) : openItems.isError ? (
          <Failed error={openItems.error} onRetry={() => void openItems.refetch()} />
        ) : items.length ? (
          <OpenItemList
            items={[...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))}
            hrefOf={openItemHref}
            voice="platform"
            describe={(item) => nameOf(item.organizationId)}
            now={now}
          />
        ) : (
          <NotificationsEmpty>
            {t('notifications.notifications.nothingIsWaitingForASystem')}
          </NotificationsEmpty>
        )}
      </NotificationsLayout>
    </div>
  );
}

/** "Mark all as read", only over every organization: one read mark covers the whole feed. */
function InboxToolbar({ canMark }: { canMark: boolean }) {
  const summary = usePlatformNotificationSummary();
  const feed = usePlatformNotificationFeed(undefined);
  const { mutate: markRead, isPending } = useMarkPlatformNotificationsRead();
  const newest = feed.data?.pages[0]?.items[0]?.sequence;
  const unread = summary.data?.unread ?? 0;
  return (
    <>
      <span className="flex-1 text-sm text-base-content/60">
        {unread
          ? t('notifications.notifications.nUnread', { n: badgeCount(unread) })
          : t('notifications.notifications.allCaughtUp')}
      </span>
      {canMark && (
        <Button
          className="btn-ghost btn-sm"
          disabled={!unread || newest === undefined}
          loading={isPending}
          onClick={() => newest !== undefined && markRead(newest)}
        >
          <Checks size={16} className="mr-1" /> {t('notifications.notifications.markAllAsRead')}
        </Button>
      )}
    </>
  );
}

function Inbox({
  organizationId,
  filter,
  now,
  describe,
}: {
  organizationId: string | undefined;
  filter: NotificationFilter;
  now: number;
  describe: (n: Notification) => string;
}) {
  const summary = usePlatformNotificationSummary();
  const feed = usePlatformNotificationFeed(organizationId);
  const [showEarlier, setShowEarlier] = useState(false);
  const earlier = usePlatformNotificationFeed(organizationId, true, showEarlier);
  const { mutate: markRead } = useMarkPlatformNotificationsRead();

  // Opening the Inbox marks what it shows as read. Only over every organization: the read mark is
  // one for the whole feed, so marking one organization's newest would pass over the others.
  const newest = organizationId ? undefined : feed.data?.pages[0]?.items[0]?.sequence;
  const lastRead = summary.data?.lastReadSequence;
  const marked = useRef(0);
  useEffect(() => {
    if (newest === undefined || lastRead === undefined) return;
    if (newest <= Math.max(marked.current, lastRead)) return;
    marked.current = newest;
    markRead(newest);
  }, [newest, lastRead, markRead]);

  if (feed.isPending) return <Loading />;
  if (feed.isError) return <Failed error={feed.error} onRetry={() => void feed.refetch()} />;

  const items = visibleNotifications(
    feed.data.pages.flatMap((page) => page.items),
    filter,
  );
  const hasEarlier = feed.data.pages[0]?.hasEarlier ?? false;
  const filtered = filter.severities.length > 0 || filter.categories.length > 0;
  const earlierItems = visibleNotifications(
    earlier.data?.pages.flatMap((page) => page.items) ?? [],
    filter,
  );

  return (
    <>
      {items.length ? (
        <NotificationList
          items={items}
          hrefOf={notificationHref}
          describe={describe}
          now={now}
          voice="platform"
        />
      ) : (
        <NotificationsEmpty>
          {filtered
            ? t('notifications.notifications.noNotificationsMatchTheseFilters')
            : hasEarlier
              ? t('notifications.notifications.nothingNewSinceYourFirstLook')
              : t('notifications.notifications.youreAllCaughtUp')}
        </NotificationsEmpty>
      )}
      {feed.hasNextPage && (
        <LoadMore loading={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()} />
      )}
      {hasEarlier &&
        !feed.hasNextPage &&
        (showEarlier ? (
          <>
            <div className="divider my-0 px-4 text-xs text-base-content/60">
              {t('notifications.notifications.beforeYourFirstLook')}
            </div>
            {earlier.isPending ? (
              <Loading />
            ) : earlier.isError ? (
              <Failed error={earlier.error} onRetry={() => void earlier.refetch()} />
            ) : earlierItems.length ? (
              <NotificationList
                items={earlierItems}
                hrefOf={notificationHref}
                describe={describe}
                now={now}
                voice="platform"
              />
            ) : (
              <NotificationsEmpty>
                {t('notifications.notifications.noEarlierNotificationsMatchTheseFilters')}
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
            <Button className="btn-link btn-sm" onClick={() => setShowEarlier(true)}>
              {t('notifications.notifications.showEarlierNotifications')}
            </Button>
          </div>
        ))}
    </>
  );
}

function ScopeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-field px-3 py-1.5 text-left text-sm hover:bg-base-300/50',
        active && 'bg-primary/10 font-semibold text-primary',
      )}
    >
      {children}
    </button>
  );
}

const Count = ({ value }: { value: number }) =>
  value > 0 ? <span className="badge badge-error badge-sm">{badgeCount(value)}</span> : null;

const Loading = () => (
  <div className="flex justify-center py-12">
    <span
      className="loading loading-spinner"
      aria-label={t('notifications.notifications.loading')}
    />
  </div>
);

function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm">
      <span className="text-error">
        {error instanceof Error
          ? error.message
          : t('notifications.notifications.notificationsCouldNotBeLoaded')}
      </span>
      <Button className="btn-sm" onClick={onRetry}>
        {t('notifications.notifications.tryAgain')}
      </Button>
    </div>
  );
}

function LoadMore({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="border-t border-base-300 px-4 py-3 text-center">
      <Button className="btn-ghost btn-sm" loading={loading} onClick={onClick}>
        {t('notifications.notifications.loadMore')}
      </Button>
    </div>
  );
}

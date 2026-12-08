import { useState, type ReactNode } from 'react';
import { CaretDown, Bell, Megaphone } from 'phosphor-react';
import { Link } from 'react-router';
import {
  AnnouncementPanel,
  agoLabel,
  announcementOf,
  badgeCount,
  detailOf,
  NotificationsEmpty,
  titleOf,
  visibleNotifications,
  useNow,
  type Notification,
} from '@octap/shared/notifications';
import type { ConsoleIdentity } from '@octap/shared/authentication';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { notificationsPath } from '@/app/notifications/links';
import { useNotificationOverview, useNotificationsAcross } from '../hooks/useNotificationOverview';
import { Accordion } from '@base-ui/react';

const row =
  'flex cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-sm hover:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-primary';

/**
 * Notifications across your organizations, on the organization list. Tick sources on the left
 * (platform announcements, and each organization) and the right shows one feed of them, newest
 * first. Only unread ones: a row opens its organization's Inbox, which marks it read. An
 * announcement opens in place.
 */
export function NotificationOverview({ identity }: { identity: ConsoleIdentity }) {
  const organizations = identity.organizations;
  const [announcements, setAnnouncements] = useState(true);
  // Organizations unticked; everything starts ticked, and one you join later shows up ticked.
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const organizationIds = organizations
    .map((org) => org.organizationId)
    .filter((id) => !hidden.has(id));

  const overview = useNotificationOverview();
  const unread = new Map(
    overview.data?.organizations.map((org) => [org.organizationId, org.unread]) ?? [],
  );
  const toggle = (id: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const unreadAnnouncement = overview.data?.announcements.unread;

  return (
    <Accordion.Root
      aria-labelledby="notification-overview"
      className="flex min-w-0 flex-col overflow-hidden rounded-box border border-base-300 bg-base-100"
      defaultValue={['notification']}
    >
      <Accordion.Item value="notification">
        <Accordion.Header className="select-none">
          <Accordion.Trigger
            className="flex items-center gap-2.5 border-b border-base-300 px-5 py-3"
            render={(props, state) => {
              return (
                <div {...props}>
                  <Bell size={18} className="opacity-70" aria-hidden />
                  <h2 id="notification-overview" className="font-semibold flex-1">
                    Notification
                    {!!unreadAnnouncement && (
                      <span className="badge badge-primary">({unreadAnnouncement})</span>
                    )}
                  </h2>
                  <CaretDown className={cn('transition-all', { 'rotate-180': !state.open })} />
                </div>
              );
            }}
          ></Accordion.Trigger>
        </Accordion.Header>

        <Accordion.Panel className="grid min-h-0 flex-1 md:grid-cols-[16rem_minmax(0,1fr)]">
          <fieldset className="flex flex-col gap-1 border-base-300 p-2 max-md:border-b md:border-r select-none">
            <legend className="sr-only">Show notifications from</legend>
            <SourceRow
              label="System announcements"
              icon={<Megaphone size={16} className="shrink-0 text-primary" aria-hidden />}
              count={overview.data?.announcements.unread}
              checked={announcements}
              onChange={() => setAnnouncements((on) => !on)}
            />
            <div className="mx-3 my-1 border-t border-base-300" />
            <div className="flex flex-col gap-1 md:max-h-80 md:overflow-y-auto">
              {organizations.map((org) => (
                <SourceRow
                  key={org.organizationId}
                  label={org.name}
                  count={unread.get(org.organizationId)}
                  checked={!hidden.has(org.organizationId)}
                  onChange={() => toggle(org.organizationId)}
                />
              ))}
            </div>
          </fieldset>

          <div className="h-96 overflow-y-auto md:h-auto md:max-h-112 md:min-h-80">
            <Feed
              identity={identity}
              organizationIds={organizationIds}
              announcements={announcements}
            />
          </div>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion.Root>
  );
}

function SourceRow({
  label,
  icon,
  count,
  checked,
  onChange,
}: {
  label: string;
  icon?: ReactNode;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className={row}>
      {icon}
      <span className="min-w-0 flex-1 truncate" title={label}>
        {label}
      </span>
      {!!count && (
        <span
          className="badge badge-primary badge-soft badge-sm tabular-nums"
          aria-label={`${count} unread`}
        >
          {badgeCount(count)}
        </span>
      )}
      <input
        type="checkbox"
        className="checkbox checkbox-sm checkbox-primary"
        checked={checked}
        onChange={onChange}
      />
    </label>
  );
}

function Feed({
  identity,
  organizationIds,
  announcements,
}: {
  identity: ConsoleIdentity;
  organizationIds: string[];
  announcements: boolean;
}) {
  const now = useNow();
  const feed = useNotificationsAcross({ organizationIds, announcements });
  // An announcement has no screen of its own: its row opens it here.
  const [opened, setOpened] = useState<Notification | null>(null);
  const byId = new Map(identity.organizations.map((org) => [org.organizationId, org]));

  if (!organizationIds.length && !announcements)
    return <NotificationsEmpty>Tick a source to see its notifications.</NotificationsEmpty>;
  if (feed.isPending) return <Loader block label="Loading latest notification" showLabel />;
  if (feed.isError) return <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />;

  const items = visibleNotifications(feed.data.pages.flatMap((page) => page.items));

  return (
    <>
      {items.length ? (
        <ul className="divide-y divide-base-300">
          {items.map((n) => {
            const org = byId.get(n.organizationId);
            const announcement = !!announcementOf(n);
            const body = (
              <FeedRow notification={n} source={announcement ? 'OctaP' : org?.name} now={now} />
            );
            return (
              <li key={n.id}>
                {announcement ? (
                  <button type="button" className={feedRow} onClick={() => setOpened(n)}>
                    {body}
                  </button>
                ) : org ? (
                  <Link className={feedRow} to={notificationsPath(org.slug)}>
                    {body}
                  </Link>
                ) : (
                  <div className={feedRow}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <NotificationsEmpty>You're all caught up.</NotificationsEmpty>
      )}
      {feed.hasNextPage && (
        <div className="border-t border-base-300 px-4 py-3 text-center">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={feed.isFetchingNextPage}
            onClick={() => void feed.fetchNextPage()}
          >
            {feed.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
      <AnnouncementPanel notification={opened} onClose={() => setOpened(null)} />
    </>
  );
}

const feedRow =
  'flex w-full items-start gap-3 px-5 py-3 text-left outline-none hover:bg-base-200 focus-visible:bg-base-200';

/** One unread notification: what happened, where, and when. */
function FeedRow({
  notification: n,
  source,
  now,
}: {
  notification: Notification;
  source?: string;
  now: number;
}) {
  const detail = detailOf(n);
  return (
    <>
      <span
        aria-hidden
        className={cn('mt-1.5 size-2 shrink-0 rounded-full bg-primary', {
          'bg-error': n.severity === 'ACTION',
          'bg-warning': n.severity === 'WARNING',
        })}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">
          {titleOf(n)}
          {n.count > 1 && <span className="ml-1.5 font-normal opacity-60">×{n.count}</span>}
        </span>
        {detail && <span className="line-clamp-1 text-sm opacity-70">{detail}</span>}
        {source && <span className="truncate text-xs opacity-60">{source}</span>}
      </span>
      <time dateTime={n.lastAt} className="shrink-0 text-xs whitespace-nowrap opacity-60">
        {agoLabel(n.lastAt, now)}
      </time>
    </>
  );
}

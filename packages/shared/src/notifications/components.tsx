import { Tabs } from '@base-ui/react/tabs';
import {
  ArrowSquareOut,
  Bell,
  ClipboardText,
  Coins,
  CreditCard,
  Gift,
  Megaphone,
  Ticket,
  Tray,
  type Icon,
} from 'phosphor-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Modal, useExitValue } from '../components';
import { cn } from '../utils';
import {
  announcementOf,
  badgeCount,
  categoryOf,
  groupByDay,
  OPEN_ITEM_ACTIONS,
  openItemTitle,
  SEVERITIES,
  shortAgo,
  titleOf,
  type Notification,
  type NotificationCategory,
  type NotificationFilter,
  type NotificationSeverity,
  type OpenItem,
} from './model';

const CATEGORY_ICONS: Record<NotificationCategory, Icon> = {
  vouchers: Ticket,
  credits: Coins,
  billing: CreditCard,
  program: Gift,
  requests: ClipboardText,
  announcements: Megaphone,
};

const SEVERITY_BADGE: Record<NotificationSeverity, string> = {
  ACTION: 'badge-error',
  WARNING: 'badge-warning',
  INFO: 'badge-ghost',
};

/**
 * The bell: a dot while anything is unread, and the number of open items, which reading never
 * lowers (only resolving them does).
 */
export function NotificationBellIcon({
  unread,
  openItems,
  size = 20,
}: {
  unread: number;
  openItems: number;
  size?: number;
}) {
  return (
    <span className="relative inline-flex">
      <Bell size={size} weight={unread > 0 ? 'fill' : 'regular'} />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -top-0.5 -left-0.5 size-2 rounded-full bg-primary ring-2 ring-base-100"
        />
      )}
      {openItems > 0 && (
        <span className="badge badge-error badge-xs absolute -top-2 -right-3 px-1 font-semibold">
          {badgeCount(openItems)}
        </span>
      )}
    </span>
  );
}

export type NotificationsTab = 'inbox' | 'action';

/**
 * The page: the tabs and filters on the left, the list on the right, as in GitHub's notifications.
 * `sidebar` adds sections under the filters (the platform's organizations).
 */
export function NotificationsLayout({
  tab,
  onTab,
  openCount,
  filters,
  sidebar,
  toolbar,
  children,
}: {
  tab: NotificationsTab;
  onTab: (tab: NotificationsTab) => void;
  openCount: number;
  filters: ReactNode;
  sidebar?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <aside className="flex shrink-0 flex-col gap-4 md:sticky md:top-4 md:w-56">
        <Tabs.Root value={tab} onValueChange={(value) => onTab(value as NotificationsTab)}>
          <Tabs.List className="flex flex-col gap-0.5" aria-label="Notifications">
            <Tabs.Tab value="inbox" className={sideItem}>
              <Tray size={18} /> <span className="flex-1">Inbox</span>
            </Tabs.Tab>
            <Tabs.Tab value="action" className={sideItem}>
              <ClipboardText size={18} /> <span className="flex-1">Needs action</span>
              {openCount > 0 && (
                <span className="badge badge-error badge-sm">{badgeCount(openCount)}</span>
              )}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
        {filters}
        {sidebar}
      </aside>

      <section className="min-w-0 flex-1 rounded-box border border-base-300 bg-base-100">
        {toolbar && (
          <div className="flex min-h-12 items-center gap-2 border-b border-base-300 px-4 py-2">
            {toolbar}
          </div>
        )}
        {children}
      </section>
    </div>
  );
}

const sideItem =
  'flex w-full cursor-pointer items-center gap-2 rounded-field px-3 py-2 text-left text-sm outline-none hover:bg-base-300/50 focus-visible:ring-2 focus-visible:ring-primary data-selected:bg-primary/10 data-selected:font-semibold data-selected:text-primary';

/** A titled group of toggles in the sidebar. */
export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="px-3 text-xs font-semibold tracking-wider text-base-content/60 uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

/** The severity and category filters, applied to the list on the client. */
export function NotificationFilters({
  filter,
  onChange,
  categories,
}: {
  filter: NotificationFilter;
  onChange: (filter: NotificationFilter) => void;
  categories: { value: NotificationCategory; label: string }[];
}) {
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return (
    <>
      <SidebarSection title="Severity">
        {SEVERITIES.map((s) => (
          <label key={s.value} className={checkRow}>
            <input
              type="checkbox"
              className="checkbox checkbox-xs"
              checked={filter.severities.includes(s.value)}
              onChange={() =>
                onChange({ ...filter, severities: toggle(filter.severities, s.value) })
              }
            />
            {s.label}
          </label>
        ))}
      </SidebarSection>
      <SidebarSection title="Category">
        {categories.map((c) => {
          const CategoryIcon = CATEGORY_ICONS[c.value];
          return (
            <label key={c.value} className={checkRow}>
              <input
                type="checkbox"
                className="checkbox checkbox-xs"
                checked={filter.categories.includes(c.value)}
                onChange={() =>
                  onChange({ ...filter, categories: toggle(filter.categories, c.value) })
                }
              />
              <CategoryIcon size={16} className="opacity-70" />
              {c.label}
            </label>
          );
        })}
      </SidebarSection>
    </>
  );
}

const checkRow =
  'flex cursor-pointer items-center gap-2 rounded-field px-3 py-1.5 text-sm hover:bg-base-300/50';

/**
 * The feed under day headings. Rows link to the screen they are about, when there is one; a row
 * with no screen opens in place with `onOpen` (an announcement's body), when given.
 */
export function NotificationList({
  items,
  hrefOf,
  onOpen,
  describe,
  now,
}: {
  items: Notification[];
  /** From `useNow`, so relative times move on. */
  now: number;
  hrefOf: (notification: Notification) => string | null;
  onOpen?: (notification: Notification) => void;
  /** A line under the title, such as the organization on the platform. */
  describe?: (notification: Notification) => ReactNode;
}) {
  return groupByDay(items, new Date(now)).map((group) => (
    <div key={group.label}>
      <h3 className="sticky top-0 z-1 border-b border-base-300 bg-base-200/80 px-4 py-1.5 text-xs font-semibold text-base-content/60 backdrop-blur">
        {group.label}
      </h3>
      <ul className="divide-y divide-base-300">
        {group.items.map((n) => (
          <NotificationRow
            key={n.id}
            notification={n}
            href={hrefOf(n)}
            onOpen={onOpen && (() => onOpen(n))}
            now={now}
          >
            {describe?.(n)}
          </NotificationRow>
        ))}
      </ul>
    </div>
  ));
}

function NotificationRow({
  notification: n,
  href,
  onOpen,
  now,
  children,
}: {
  notification: Notification;
  href: string | null;
  onOpen?: () => void;
  now: number;
  children?: ReactNode;
}) {
  const category = categoryOf(n.type);
  const CategoryIcon = category ? CATEGORY_ICONS[category] : Bell;
  const body = (
    <>
      <span
        aria-hidden
        className={cn('size-2 shrink-0 rounded-full', n.unread ? 'bg-primary' : 'bg-transparent')}
      />
      <CategoryIcon size={18} className="shrink-0 opacity-70" />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate', n.unread && 'font-semibold')}>
          {titleOf(n)}
          {n.count > 1 && <span className="ml-1.5 text-base-content/60">×{n.count}</span>}
        </span>
        {children && (
          <span className="block truncate text-xs text-base-content/60">{children}</span>
        )}
      </span>
      <span className={cn('badge badge-xs shrink-0 font-semibold', SEVERITY_BADGE[n.severity])}>
        {n.severity}
      </span>
      <time
        dateTime={n.lastAt}
        title={new Date(n.lastAt).toLocaleString('en-GB')}
        className="w-14 shrink-0 text-right text-xs text-base-content/60"
      >
        {shortAgo(n.lastAt, now)}
      </time>
    </>
  );
  const row = 'flex items-center gap-3 px-4 py-2.5 text-sm';
  return (
    <li>
      {href ? (
        <Link to={href} className={cn(row, 'hover:bg-base-200')}>
          {n.unread && <span className="sr-only">Unread: </span>}
          {body}
        </Link>
      ) : onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cn(row, 'w-full cursor-pointer text-left hover:bg-base-200')}
        >
          {n.unread && <span className="sr-only">Unread: </span>}
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

/**
 * Open items, oldest first. Each has one button to the screen that resolves it, and no dismiss:
 * an item leaves when it is resolved.
 */
export function OpenItemList({
  items,
  hrefOf,
  describe,
  now,
}: {
  items: OpenItem[];
  now: number;
  hrefOf: (item: OpenItem) => string | null;
  describe?: (item: OpenItem) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-base-300">
      {items.map((item) => {
        const href = hrefOf(item);
        const extra = describe?.(item);
        return (
          <li key={`${item.kind}:${item.id}`} className="flex items-center gap-3 px-4 py-3 text-sm">
            <ClipboardText size={18} className="shrink-0 text-error" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{openItemTitle(item)}</span>
              <span className="block truncate text-xs text-base-content/60">
                Waiting since {shortAgo(item.createdAt, now)}
                {extra && <> · {extra}</>}
              </span>
            </span>
            {href && (
              <Link to={href} className="btn btn-primary btn-sm shrink-0">
                {OPEN_ITEM_ACTIONS[item.kind]}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A quiet message in place of a list. */
export function NotificationsEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-base-content/60">
      <Tray size={28} className="opacity-50" />
      {children}
    </div>
  );
}

/** An announcement from OctaP (OCT-396) in full: its body, and its link as a button. */
export function AnnouncementPanel({
  notification,
  onClose,
}: {
  notification: Notification | null;
  onClose: () => void;
}) {
  const shown = useExitValue(notification);
  const announcement = shown ? announcementOf(shown) : null;
  return (
    <Modal
      open={!!notification && !!announcement}
      onOpenChange={(open) => !open && onClose()}
      title={announcement?.title ?? 'Announcement'}
      description={shown && `From OctaP · ${new Date(shown.lastAt).toLocaleString('en-GB')}`}
      size="sm"
      footer={
        announcement?.link && (
          <a
            href={announcement.link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
          >
            Open link <ArrowSquareOut size={14} aria-hidden />
          </a>
        )
      }
    >
      {announcement?.body ? (
        <p className="text-sm whitespace-pre-line">{announcement.body}</p>
      ) : (
        <p className="text-sm text-base-content/60">No more details.</p>
      )}
    </Modal>
  );
}

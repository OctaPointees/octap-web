import { Tabs } from '@base-ui/react/tabs';
import {
  ArrowSquareOut,
  Bell,
  ClipboardText,
  Coins,
  CreditCard,
  Gift,
  Megaphone,
  ShareNetwork,
  Ticket,
  Tray,
  type Icon,
} from 'phosphor-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Modal, useExitValue } from '../components';
import { cn } from '../utils';
import {
  agoLabel,
  announcementOf,
  badgeCount,
  CATEGORIES,
  categoryOf,
  detailOf,
  dayGroupLabel,
  groupByDay,
  NOTIFICATION_ACTIONS,
  notificationAction,
  type NotificationVoice,
  OPEN_ITEM_ACTIONS,
  openItemTitle,
  SEVERITIES,
  type SeverityCounts,
  shortAgo,
  titleOf,
  type Notification,
  type NotificationCategory,
  type NotificationFilter,
  type NotificationSeverity,
  type OpenItem,
} from './model';
import { dateFormat, t } from '../i18n';

const CATEGORY_ICONS: Record<NotificationCategory, Icon> = {
  vouchers: Ticket,
  credits: Coins,
  billing: CreditCard,
  program: Gift,
  requests: ClipboardText,
  webhooks: ShareNetwork,
  announcements: Megaphone,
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

/** Announcements only where the page offers it (the platform's, which sends them). */
export type NotificationsTab = 'inbox' | 'action' | 'announcements';

/** The tint of a row's icon: by severity when something is wrong, else by what it is about. */
const CATEGORY_TONES: Record<NotificationCategory, string> = {
  vouchers: 'bg-success/10 text-success',
  credits: 'bg-secondary/10 text-secondary',
  billing: 'bg-info/10 text-info',
  program: 'bg-base-200 text-base-content/70',
  requests: 'bg-base-200 text-base-content/70',
  webhooks: 'bg-base-200 text-base-content/70',
  announcements: 'bg-primary/10 text-primary',
};

const CATEGORY_BADGES: Record<NotificationCategory, string> = {
  vouchers: 'badge-success',
  credits: 'badge-secondary',
  billing: 'badge-info',
  program: 'badge-neutral',
  requests: 'badge-neutral',
  webhooks: 'badge-neutral',
  announcements: 'badge-primary',
};

const SEVERITY_TONES: Partial<Record<NotificationSeverity, string>> = {
  ACTION: 'border border-error/30 bg-error/10 text-error',
  WARNING: 'border border-warning/30 bg-warning/10 text-warning',
};

/** A category's name, read when shown so it follows the chosen language. */
const categoryLabel = (category: NotificationCategory) =>
  CATEGORIES.find((c) => c.value === category)?.label ?? category;

/**
 * The page: the tabs and filters on the left, the list in a panel on the right. `sidebar` adds
 * sections under the filters (the platform's organizations); `toolbar` is the panel's header.
 */
export function NotificationsLayout({
  tab,
  onTab,
  unreadCount = 0,
  openCount,
  announcements = false,
  filters,
  sidebar,
  toolbar,
  children,
}: {
  tab: NotificationsTab;
  onTab: (tab: NotificationsTab) => void;
  /** On the Inbox tab. */
  unreadCount?: number;
  openCount: number;
  /** Offer the Announcements tab: what the platform told organizations. */
  announcements?: boolean;
  filters: ReactNode;
  sidebar?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      {/* Stays a step below the sticky toolbar while the window scrolls. */}
      <aside className="flex shrink-0 flex-col gap-3 md:sticky md:top-[calc(var(--size-main-toolbar)+1rem)] md:w-60">
        <Tabs.Root value={tab} onValueChange={(value) => onTab(value as NotificationsTab)}>
          <Tabs.List
            className="flex flex-col gap-0.5"
            aria-label={t('notifications.components.notifications')}
          >
            <Tabs.Tab value="inbox" className={sideTab}>
              <Tray size={18} aria-hidden />{' '}
              <span className="flex-1">{t('notifications.components.inbox')}</span>
              {unreadCount > 0 && (
                <span className="badge badge-sm border-base-300 bg-base-100 font-semibold">
                  {badgeCount(unreadCount)}
                </span>
              )}
            </Tabs.Tab>
            <Tabs.Tab value="action" className={sideTab}>
              <ClipboardText size={18} aria-hidden />{' '}
              <span className="flex-1">{t('notifications.components.needsAction')}</span>
              {openCount > 0 && (
                <span className="badge badge-soft badge-warning badge-sm font-semibold">
                  {badgeCount(openCount)}
                </span>
              )}
            </Tabs.Tab>
            {announcements && (
              <Tabs.Tab value="announcements" className={sideTab}>
                <Megaphone size={18} aria-hidden />{' '}
                <span className="flex-1">{t('notifications.components.announcements')}</span>
              </Tabs.Tab>
            )}
          </Tabs.List>
        </Tabs.Root>
        {filters}
        {sidebar}
      </aside>

      {/* Clipped, not hidden: `overflow-hidden` would trap the sticky day headings inside the panel. */}
      <section className="min-w-0 flex-1 overflow-clip rounded-box border border-base-300 bg-base-100">
        {toolbar && (
          <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 border-b border-base-300 px-4 py-2">
            {toolbar}
          </div>
        )}
        {children}
      </section>
    </div>
  );
}

const sideTab =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-field px-3 py-2 text-left text-sm outline-none transition-colors duration-(--motion-fast) hover:bg-base-300/50 focus-visible:ring-2 focus-visible:ring-primary data-active:bg-primary/10 data-active:font-semibold data-active:text-primary';

/** A titled group in the sidebar, under a line. */
export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-base-300 pt-3">
      <h3 className="px-1 text-xs font-semibold tracking-wider text-base-content/60 uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

/** The dot before each severity filter; "All" has none. */
const SEVERITY_DOTS: Record<NotificationSeverity | 'ALL', string> = {
  get ALL() {
    return t('notifications.components.hidden');
  },

  ACTION: 'bg-error',
  WARNING: 'bg-warning',
  INFO: 'bg-info',
};

/**
 * The severity and category filters, applied to the list on the client. Severity is one choice;
 * categories toggle, and `counts` shows how many of each the list has.
 */
export function NotificationFilters({
  filter,
  onChange,
  categories,
  counts,
  severityCounts,
}: {
  filter: NotificationFilter;
  onChange: (filter: NotificationFilter) => void;
  categories: { value: NotificationCategory; label: string }[];
  counts?: Partial<Record<NotificationCategory, number>>;
  /** How many of each severity the list has, and in all; from `severityCounts`. */
  severityCounts?: SeverityCounts;
}) {
  const severity = filter.severities.length === 1 ? filter.severities[0] : null;
  const pills: { value: NotificationSeverity | null; label: string }[] = [
    { value: null, label: t('notifications.components.all') },
    ...SEVERITIES,
  ];
  return (
    <>
      <SidebarSection title={t('notifications.components.severity')}>
        <div
          className="flex flex-col gap-1"
          role="group"
          aria-label={t('notifications.components.severity')}
        >
          {pills.map((pill) => {
            const on = pill.value === severity;
            const count = severityCounts?.[pill.value ?? 'total'];
            return (
              <button
                key={pill.label}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...filter, severities: pill.value ? [pill.value] : [] })}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2.5 rounded-full border py-1 pr-1 pl-3 text-left text-sm transition-colors duration-(--motion-fast) outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  on
                    ? 'border-neutral bg-neutral font-semibold text-neutral-content'
                    : 'border-base-300 bg-base-100 hover:border-base-content/30',
                )}
              >
                <span
                  aria-hidden
                  className={cn('size-2 shrink-0 rounded-full', SEVERITY_DOTS[pill.value ?? 'ALL'])}
                />
                <span className="flex-1">{pill.label}</span>
                {count !== undefined && (
                  <span
                    className={cn(
                      'min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums',
                      on ? 'bg-neutral-content/20' : 'bg-base-200',
                    )}
                  >
                    {badgeCount(count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </SidebarSection>
      <SidebarSection title={t('notifications.components.category')}>
        <div
          className="flex flex-col gap-0.5"
          role="group"
          aria-label={t('notifications.components.category')}
        >
          {categories.map((c) => {
            const CategoryIcon = CATEGORY_ICONS[c.value];
            const on = filter.categories.includes(c.value);
            const count = counts?.[c.value] ?? 0;
            return (
              <button
                key={c.value}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onChange({
                    ...filter,
                    categories: on
                      ? filter.categories.filter((v) => v !== c.value)
                      : [...filter.categories, c.value],
                  })
                }
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-field px-3 py-1.5 text-left text-sm transition-colors duration-(--motion-fast) outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  on ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-base-300/40',
                )}
              >
                <CategoryIcon size={16} className="opacity-70" aria-hidden />
                <span className="flex-1">{c.label}</span>
                {count > 0 && (
                  <span className="text-xs font-semibold tabular-nums opacity-70">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </SidebarSection>
    </>
  );
}

/** A read notification steps back a little, and comes forward again under the pointer. */
const readFade = (n: Notification) =>
  !n.unread && 'opacity-60 transition-opacity duration-(--motion-fast) group-hover:opacity-100';

/** The rounded square a row's icon sits in, tinted by severity or category. */
function RowIcon({
  notification: n,
  className,
}: {
  notification: Notification;
  className?: string | false;
}) {
  const category = categoryOf(n.type);
  const CategoryIcon = category ? CATEGORY_ICONS[category] : Bell;
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-field',
        className,
        SEVERITY_TONES[n.severity] ??
          (category ? CATEGORY_TONES[category] : 'bg-base-200 text-base-content/70'),
      )}
    >
      <CategoryIcon size={18} />
    </span>
  );
}

/** "Warning" or "Needs action" when something is wrong, else what the notification is about. */
function RowBadge({ notification: n }: { notification: Notification }) {
  const category = categoryOf(n.type);
  if (n.severity !== 'INFO' || !category)
    return (
      <span
        className={cn(
          'badge badge-soft badge-sm shrink-0 font-semibold',
          n.severity === 'ACTION' ? 'badge-error' : n.severity === 'WARNING' ? 'badge-warning' : '',
        )}
      >
        {n.severity === 'ACTION'
          ? t('notifications.components.needsAction')
          : n.severity === 'WARNING'
            ? t('notifications.components.warning')
            : t('notifications.components.info')}
      </span>
    );
  return (
    <span
      className={cn('badge badge-soft badge-sm shrink-0 font-semibold', CATEGORY_BADGES[category])}
    >
      {categoryLabel(category)}
    </span>
  );
}

const UnreadDot = () => (
  <>
    <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />
    <span className="sr-only">{t('notifications.components.unread')} </span>
  </>
);

/**
 * The feed under day headings. Each row has a button to the screen it is about, when there is one;
 * a row with no screen opens in place with `onOpen` (an announcement's body), when given.
 */
export function NotificationList({
  items,
  hrefOf,
  onOpen,
  describe,
  actionOf,
  now,
  voice = 'organization',
}: {
  items: Notification[];
  /** A small extra action beside the time, such as the business console's Trace. */
  actionOf?: (notification: Notification) => ReactNode;
  /** Who reads it: a System Admin is told what happened to an organization. */
  voice?: NotificationVoice;
  /** From `useNow`, so relative times move on. */
  now: number;
  hrefOf: (notification: Notification) => string | null;
  onOpen?: (notification: Notification) => void;
  /** A line under the detail, such as the organization on the platform. */
  describe?: (notification: Notification) => ReactNode;
}) {
  return groupByDay(items, new Date(now)).map((group) => (
    <div key={group.label}>
      <h3 className="sticky top-(--size-main-toolbar) z-1 border-b border-base-300 bg-base-200/90 px-4 py-1.5 text-xs font-medium text-base-content/70 backdrop-blur">
        {dayGroupLabel(group.label)}
      </h3>
      <ul className="divide-y divide-base-300 border-b border-base-300 last:border-b-0">
        {group.items.map((n) => (
          <NotificationRow
            key={n.id}
            notification={n}
            href={hrefOf(n)}
            onOpen={onOpen && (() => onOpen(n))}
            now={now}
            voice={voice}
            action={actionOf?.(n)}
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
  voice,
  action,
  children,
}: {
  voice: NotificationVoice;
  action?: ReactNode;
  notification: Notification;
  href: string | null;
  onOpen?: () => void;
  now: number;
  children?: ReactNode;
}) {
  const category = categoryOf(n.type);
  const detail = detailOf(n, voice);
  const label = category ? notificationAction(category, voice) : t('notifications.components.open');
  const button = cn(
    'btn btn-sm shrink-0',
    n.severity === 'ACTION' ? 'btn-primary' : 'border-base-300 bg-base-100 font-medium',
  );
  return (
    <li
      className={cn(
        'group flex items-start gap-3 px-4 py-3 transition-colors duration-(--motion-fast)',
        {
          'bg-warning/5': n.severity === 'WARNING',
          'bg-error/5': n.severity === 'ACTION',
        },
      )}
    >
      <RowIcon notification={n} className={readFade(n)} />
      <div className={cn('min-w-0 flex-1', readFade(n))}>
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {n.unread && <UnreadDot />}
          <span className="font-semibold">
            {titleOf(n, voice)}
            {n.count > 1 && (
              <span className="ml-1.5 font-normal text-base-content/60">×{n.count}</span>
            )}
          </span>
          <RowBadge notification={n} />
        </p>
        {detail && <p className="mt-0.5 text-sm text-base-content/70">{detail}</p>}
        {children && <p className="mt-0.5 truncate text-xs text-base-content/60">{children}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3 self-center max-sm:flex-col max-sm:items-end max-sm:gap-2">
        <time
          dateTime={n.lastAt}
          title={dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(n.lastAt))}
          className={cn('text-sm whitespace-nowrap text-base-content/60', readFade(n))}
        >
          {agoLabel(n.lastAt, now)}
        </time>
        {action}
        {href ? (
          <Link to={href} className={button}>
            {label}
          </Link>
        ) : onOpen ? (
          <button type="button" onClick={onOpen} className={button}>
            {label}
          </button>
        ) : null}
      </div>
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
  voice = 'organization',
}: {
  items: OpenItem[];
  now: number;
  hrefOf: (item: OpenItem) => string | null;
  describe?: (item: OpenItem) => ReactNode;
  voice?: NotificationVoice;
}) {
  return (
    <ul className="divide-y divide-base-300">
      {items.map((item) => {
        const href = hrefOf(item);
        const extra = describe?.(item);
        return (
          <li
            key={`${item.kind}:${item.id}`}
            className="flex items-start gap-3 bg-warning/5 px-4 py-3"
          >
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-field border border-warning/30 bg-warning/10 text-warning"
            >
              <ClipboardText size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{openItemTitle(item, voice)}</p>
              <p className="mt-0.5 text-sm text-base-content/70">
                {t('notifications.components.waitingSinceCreatedat', {
                  createdAt: agoLabel(item.createdAt, now),
                })}
                {extra && <> · {extra}</>}
              </p>
            </div>
            {href && (
              <Link to={href} className="btn btn-primary btn-sm shrink-0 self-center">
                {OPEN_ITEM_ACTIONS[item.kind]}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The bell's short list: the newest few, each row one link to its screen. A row that needs action
 * shows what its button would do; the screen is where it's done.
 */
export function NotificationPreviewList({
  items,
  hrefOf,
  onOpen,
  now,
}: {
  items: Notification[];
  now: number;
  hrefOf: (notification: Notification) => string | null;
  /** Called after a row is followed, or for a row with no screen (an announcement). */
  onOpen: (notification: Notification) => void;
}) {
  return (
    <ul className="divide-y divide-base-300">
      {items.map((n) => {
        const href = hrefOf(n);
        const detail = detailOf(n);
        const category = categoryOf(n.type);
        const body = (
          <>
            <RowIcon notification={n} className={cn('size-10', readFade(n))} />
            <span className={cn('min-w-0 flex-1', readFade(n))}>
              <span className="flex items-start gap-2">
                <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
                  {n.unread && <UnreadDot />}
                  <span className="line-clamp-2">{titleOf(n)}</span>
                </span>
                <time dateTime={n.lastAt} className="shrink-0 text-xs text-base-content/60">
                  {shortAgo(n.lastAt, now)}
                </time>
              </span>
              {detail && (
                <span className="mt-0.5 line-clamp-2 block text-xs text-base-content/70">
                  {detail}
                </span>
              )}
              {n.severity === 'ACTION' && category && (
                <span aria-hidden className="btn btn-primary btn-xs mt-2">
                  {NOTIFICATION_ACTIONS[category]}
                </span>
              )}
            </span>
          </>
        );
        const row = cn(
          'group flex w-full items-start gap-3 px-5 py-3 text-left text-sm transition-colors duration-(--motion-fast)',
          n.severity === 'INFO' ? 'hover:bg-base-200' : 'bg-warning/5 hover:bg-warning/10',
        );
        return (
          <li key={n.id}>
            {href ? (
              <Link to={href} className={row} onClick={() => onOpen(n)}>
                {body}
              </Link>
            ) : (
              <button type="button" className={cn(row, 'cursor-pointer')} onClick={() => onOpen(n)}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The bell's open items, each a link to the screen that resolves it. */
export function OpenItemPreviewList({
  items,
  hrefOf,
  onOpen,
  now,
}: {
  items: OpenItem[];
  now: number;
  hrefOf: (item: OpenItem) => string | null;
  onOpen: () => void;
}) {
  return (
    <ul className="divide-y divide-base-300">
      {items.map((item) => {
        const href = hrefOf(item);
        const body = (
          <>
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-box border border-warning/30 bg-warning/10 text-warning"
            >
              <ClipboardText size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{openItemTitle(item)}</span>
              <span className="mt-0.5 block text-xs text-base-content/70">
                {t('notifications.components.waitingSinceCreatedat', {
                  createdAt: agoLabel(item.createdAt, now),
                })}
              </span>
              {href && (
                <span aria-hidden className="btn btn-primary btn-xs mt-2">
                  {OPEN_ITEM_ACTIONS[item.kind]}
                </span>
              )}
            </span>
          </>
        );
        const row = 'flex items-start gap-3 bg-warning/5 px-5 py-3 text-sm';
        return (
          <li key={`${item.kind}:${item.id}`}>
            {href ? (
              <Link to={href} className={cn(row, 'hover:bg-warning/10')} onClick={onOpen}>
                {body}
              </Link>
            ) : (
              <div className={row}>{body}</div>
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
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-base-content/60">
      <Tray size={28} className="opacity-50" aria-hidden />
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
      title={announcement?.title ?? t('notifications.components.announcement')}
      description={
        shown &&
        t('notifications.components.fromOctapValue', {
          value: dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(
            new Date(shown.lastAt),
          ),
        })
      }
      size="sm"
      footer={
        announcement?.link && (
          <a
            href={announcement.link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
          >
            {t('notifications.components.openLink')} <ArrowSquareOut size={14} aria-hidden />
          </a>
        )
      }
    >
      {announcement?.body ? (
        <p className="text-sm whitespace-pre-line">{announcement.body}</p>
      ) : (
        <p className="text-sm text-base-content/60">
          {t('notifications.components.noMoreDetails')}
        </p>
      )}
    </Modal>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import { Popover } from '@base-ui/react/popover';
import { Buildings, Checks, FileText, IdentificationCard, type Icon } from 'phosphor-react';
import type { ConsoleOnboardingNotificationsResponse } from '@octap/internal-sdk';
import {
  agoLabel,
  badgeCount,
  NotificationBellIcon,
  NotificationsEmpty,
  useNow,
} from '@octap/shared/notifications';
import { t } from '@octap/shared/i18n';
import { cn } from '@/utils/cn';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { archivedAuditPath } from '@/app/audit/domain/audit';
import {
  useAccountNotifications,
  useMarkAccountNotificationsRead,
} from '../hooks/useAccountNotifications';
import { useOrganizationRequests } from '../hooks/useOrganizationRequests';
import { applicationPath, organizationPath } from '../utils';

type AccountNotification = ConsoleOnboardingNotificationsResponse['items'][number];
type Tone = 'success' | 'warning' | 'error' | 'neutral';

/** What each kind is about (its icon) and how it went (its tint). */
const KIND: Record<AccountNotification['kind'], { icon: Icon; tone: Tone }> = {
  APPLICATION_SENT: { icon: FileText, tone: 'neutral' },
  APPLICATION_APPROVED: { icon: FileText, tone: 'success' },
  APPLICATION_REJECTED: { icon: FileText, tone: 'error' },
  APPLICATION_CANCELLED: { icon: FileText, tone: 'neutral' },
  IDENTITY_PASSED: { icon: IdentificationCard, tone: 'success' },
  IDENTITY_FAILED: { icon: IdentificationCard, tone: 'warning' },
  CERTIFICATE_SENT: { icon: FileText, tone: 'neutral' },
  AUTHORIZATION_SENT: { icon: FileText, tone: 'neutral' },
  DOCUMENTS_RETURNED: { icon: FileText, tone: 'warning' },
  ORGANIZATION_VERIFIED: { icon: Buildings, tone: 'success' },
  ORGANIZATION_SUSPENSION_SCHEDULED: { icon: Buildings, tone: 'warning' },
  ORGANIZATION_SUSPENDED: { icon: Buildings, tone: 'error' },
  ORGANIZATION_SUSPENSION_CANCELLED: { icon: Buildings, tone: 'neutral' },
  ORGANIZATION_REINSTATED: { icon: Buildings, tone: 'success' },
  ORGANIZATION_CLOSURE_SCHEDULED: { icon: Buildings, tone: 'warning' },
  ORGANIZATION_CLOSURE_CANCELLED: { icon: Buildings, tone: 'neutral' },
  ORGANIZATION_CLOSED: { icon: Buildings, tone: 'neutral' },
};

const TONES: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
  neutral: 'bg-base-200 text-base-content/70',
};

/**
 * Where a notification leads: the organization while the account is its member (a closed one on
 * its sealed records), the verification while its application waits, nowhere once it was decided
 * against: there, its result page.
 */
function hrefOf(
  item: AccountNotification,
  pending: Set<string>,
  requestOf: Map<string, string>,
): string | null {
  // A rejected or withdrawn application opens its result page.
  const request = requestOf.get(item.organizationId);
  if ((item.kind === 'APPLICATION_REJECTED' || item.kind === 'APPLICATION_CANCELLED') && request)
    return applicationPath(request);
  if (item.organizationSlug)
    return item.kind === 'ORGANIZATION_CLOSED'
      ? archivedAuditPath(item.organizationSlug)
      : organizationPath(item.organizationSlug);
  if (pending.has(item.organizationId)) return `/verify/${item.organizationId}`;
  return request ? applicationPath(request) : null;
}

/**
 * The account's bell, on the pages above any organization (the organization list, onboarding): what
 * happened to its applications, identity checks and documents, and to its organizations. The
 * applications themselves are listed from their own button on the organization list.
 */
export function AccountNotificationBell() {
  const notifications = useAccountNotifications();
  const unread = notifications.data?.unreadCount ?? 0;
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={t('organization.accountNotifications.bellLabel', { count: unread })}
        className="btn btn-ghost btn-square btn-sm"
      >
        {/* A dot for unread ones, no count. */}
        <NotificationBellIcon unread={unread} openItems={0} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-40">
          <Popover.Popup className="flex max-h-[min(36rem,calc(100dvh-5rem))] w-[min(28rem,calc(100vw-1rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-xl outline-none transition-[scale,opacity] duration-(--motion-fast) ease-enter data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Panel onClose={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
  const notifications = useAccountNotifications();
  const requests = useOrganizationRequests();
  const markRead = useMarkAccountNotificationsRead();
  const now = useNow();
  const unread = notifications.data?.unreadCount ?? 0;
  const readAt = notifications.data?.readAt ? new Date(notifications.data.readAt).getTime() : 0;
  const applications = requests.data ?? [];
  const pending = new Set(
    applications.filter((item) => item.status === 'PENDING').map((item) => item.organizationId),
  );
  const requestOf = new Map(applications.map((item) => [item.organizationId, item.id]));

  return (
    <>
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <Popover.Title className="text-base font-bold">
          {t('organization.accountNotifications.title')}
        </Popover.Title>
        {unread > 0 && (
          <span className="badge badge-soft badge-warning badge-sm border-warning/30 font-semibold">
            {t('organization.accountNotifications.unread', { count: badgeCount(unread) })}
          </span>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm ml-auto font-medium"
          disabled={unread === 0 || markRead.isPending}
          onClick={() => markRead.mutate()}
        >
          <Checks size={16} className="mr-1" aria-hidden />
          {t('organization.accountNotifications.markAllRead')}
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-base-300">
        {notifications.isPending ? (
          <Loader block />
        ) : notifications.isError ? (
          <ErrorState error={notifications.error} onRetry={() => void notifications.refetch()} />
        ) : notifications.data.items.length ? (
          <ul className="divide-y divide-base-300">
            {notifications.data.items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                unread={new Date(item.occurredAt).getTime() > readAt}
                href={hrefOf(item, pending, requestOf)}
                now={now}
                onOpen={onClose}
              />
            ))}
          </ul>
        ) : (
          <NotificationsEmpty>{t('organization.accountNotifications.empty')}</NotificationsEmpty>
        )}
      </div>
    </>
  );
}

function NotificationRow({
  item,
  unread,
  href,
  now,
  onOpen,
}: {
  item: AccountNotification;
  unread: boolean;
  href: string | null;
  now: number;
  onOpen: () => void;
}) {
  const kind = KIND[item.kind];
  const KindIcon = kind.icon;
  const detail =
    item.kind === 'APPLICATION_REJECTED'
      ? t('organization.organizationPicker.applicationRejected')
      : item.kind === 'DOCUMENTS_RETURNED' && item.reason
        ? t('organization.verificationPage.reason', { reason: item.reason })
        : null;
  const body = (
    <>
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full',
          TONES[kind.tone],
        )}
      >
        <KindIcon size={16} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm', unread && 'font-semibold')}>
          {t(`organization.accountNotifications.kinds.${item.kind}`, {
            name: item.organizationName,
          })}
        </span>
        {detail && <span className="mt-0.5 block text-xs opacity-70">{detail}</span>}
        <span className="mt-0.5 block text-xs opacity-60">{agoLabel(item.occurredAt, now)}</span>
      </span>
      {unread && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
    </>
  );
  return (
    <li>
      {href ? (
        <Link to={href} onClick={onOpen} className="flex gap-3 px-5 py-3 hover:bg-base-200">
          {body}
        </Link>
      ) : (
        <div className="flex gap-3 px-5 py-3">{body}</div>
      )}
    </li>
  );
}

import { Link } from 'react-router';
import { bellLabel, NotificationBellIcon } from '@octap/shared/notifications';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useNotificationSummary } from '@/app/notifications/hooks/useNotifications';
import { notificationsPath } from '@/app/notifications/links';

/** The bell in the top bar: a dot for unread, a number for open items. Opens the page. */
export function NotificationBell() {
  const { slug } = useOrganization();
  const summary = useNotificationSummary();
  const unread = summary.data?.unread ?? 0;
  const openItems = summary.data?.openItems.total ?? 0;
  return (
    <Link
      to={notificationsPath(slug)}
      aria-label={bellLabel(unread, openItems)}
      title={bellLabel(unread, openItems)}
      className="btn btn-ghost btn-square btn-sm"
    >
      <NotificationBellIcon unread={unread} openItems={openItems} />
    </Link>
  );
}

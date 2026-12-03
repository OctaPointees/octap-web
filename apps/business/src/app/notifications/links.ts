import type { Notification, OpenItem } from '@octap/shared/notifications';
import { checkoutPath, organizationPath, programSettingsPath } from '@/app/organization/utils';

/** The notifications page of an organization, which the bell opens. */
export const notificationsPath = (slug: string, tab?: 'action') =>
  `${organizationPath(slug)}/notifications${tab ? `?tab=${tab}` : ''}`;

const voucherPath = (slug: string, voucherId: unknown) =>
  typeof voucherId === 'string' && voucherId
    ? `${organizationPath(slug, 'vouchers')}?open=${encodeURIComponent(voucherId)}`
    : organizationPath(slug, 'vouchers');

/** The screen a notification is about. License and payment ones lead to Plan & Billing. */
export function notificationHref(slug: string, notification: Notification): string | null {
  const { type, data } = notification;
  if (type.startsWith('voucher.')) return voucherPath(slug, data.voucherId);
  if (type.startsWith('credits.')) return organizationPath(slug, 'transactions');
  if (type.startsWith('budget.') || type.startsWith('program.')) return programSettingsPath(slug);
  if (type === 'organization.change_request.decided') return programSettingsPath(slug);
  if (type.startsWith('license.')) return organizationPath(slug, 'billing');
  return null;
}

/** The screen that resolves an open item. */
export function openItemHref(slug: string, item: OpenItem): string | null {
  switch (item.kind) {
    case 'voucherApproval':
      return voucherPath(slug, item.voucherId);
    case 'voucherPublishFailed':
      return voucherPath(slug, item.id);
    case 'licenseRenewal':
      return checkoutPath(slug, { renew: true });
    case 'paymentUnderpaid':
      return organizationPath(slug, 'billing');
    default:
      return null;
  }
}

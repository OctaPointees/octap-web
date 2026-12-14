import { evidenceSearch, type EvidenceRef } from '@octap/shared/evidence';
import type { Notification, OpenItem } from '@octap/shared/notifications';
import {
  campaignPath,
  checkoutPath,
  organizationPath,
  programSettingsPath,
  settingsPath,
  transactionsPath,
  voucherPath,
  webhookPath,
} from '@/app/organization/utils';
import { PROGRAM_REQUEST_TYPES } from '@/app/settings/domain/program';

/** The notifications page of an organization, which the bell opens. */
export const notificationsPath = (slug: string, tab?: 'action') =>
  `${organizationPath(slug)}/notifications${tab ? `?tab=${tab}` : ''}`;

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

const voucherLink = (slug: string, voucherId: unknown) =>
  isId(voucherId) ? voucherPath(slug, voucherId) : organizationPath(slug, 'vouchers');

/**
 * Where a decided change request shows: the team for an ownership transfer, the program or legal
 * identity settings for theirs, else the general settings.
 */
const decidedRequestPath = (slug: string, requestType: unknown) =>
  requestType === 'TRANSFER_OWNERSHIP'
    ? organizationPath(slug, 'team')
    : (PROGRAM_REQUEST_TYPES as readonly unknown[]).includes(requestType)
      ? programSettingsPath(slug)
      : requestType === 'UPDATE_IDENTITY'
        ? settingsPath(slug, 'identity')
        : settingsPath(slug);

/** The program settings with a ledger record open over them. */
const programEvidencePath = (slug: string, ref: EvidenceRef) =>
  `${programSettingsPath(slug)}${evidenceSearch(ref)}`;

/**
 * The screen a notification is about. License and payment ones lead to Plan & Billing. One that a
 * ledger record settles opens its evidence there too: a single failed earn, a top-up that went
 * through, a new earn rate.
 */
export function notificationHref(slug: string, notification: Notification): string | null {
  const { type, data } = notification;
  if (type.startsWith('voucher.')) return voucherLink(slug, data.voucherId);
  if (type === 'credits.earn.failed' && notification.count === 1 && isId(data.transactionId))
    return `${organizationPath(slug, 'transactions')}${evidenceSearch({ kind: 'transaction', transactionId: data.transactionId })}`;
  // Several failed earns: the list of failed earns.
  if (type === 'credits.earn.failed')
    return transactionsPath(slug, { type: 'earn', status: 'failed' });
  // Earns waiting for budget: where the Owner tops up and sees what it takes.
  // Not in the published contracts yet (0.7.0 adds it): compared as a string until then.
  if ((type as string) === 'credits.earn.awaiting_budget') return programSettingsPath(slug);
  if (type.startsWith('credits.')) return transactionsPath(slug);
  if (type === 'budget.topped_up') return programEvidencePath(slug, { kind: 'budget' });
  if (type === 'program.earn_rate.changed') return programEvidencePath(slug, { kind: 'program' });
  if (type.startsWith('budget.') || type.startsWith('program.')) return programSettingsPath(slug);
  if (type === 'organization.change_request.decided')
    return decidedRequestPath(slug, data.requestType);
  if (type.startsWith('license.')) return organizationPath(slug, 'billing');
  // An endpoint OctaP turned off: its failed deliveries, ready to send again once it's fixed.
  if (type === 'webhook.endpoint.auto_disabled' && isId(data.endpointId))
    return webhookPath(slug, data.endpointId, { status: 'failed' });
  if (type.startsWith('webhook.')) return organizationPath(slug, 'webhooks');
  return null;
}

/** The screen that resolves an open item. */
export function openItemHref(slug: string, item: OpenItem): string | null {
  switch (item.kind) {
    case 'voucherApproval':
      return voucherLink(slug, item.voucherId);
    case 'voucherPublishFailed':
      return voucherLink(slug, item.id);
    case 'campaignApproval':
      return campaignPath(slug, item.id);
    case 'licenseRenewal':
      return checkoutPath(slug, { renew: true });
    case 'paymentUnderpaid':
      return organizationPath(slug, 'billing');
    default:
      // Newer than the contracts this app is built with: the next authorization letter, on the verify page.
      return (item as { kind: string }).kind === 'authorizationRenewal'
        ? `/verify/${encodeURIComponent(item.organizationId ?? '')}`
        : null;
  }
}

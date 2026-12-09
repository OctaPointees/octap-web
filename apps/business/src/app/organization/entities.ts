import { evidenceSearch } from '@octap/shared/evidence';
import {
  billingPath,
  campaignPath,
  memberPath,
  organizationPath,
  refundPolicyPath,
  voucherPath,
} from './utils';

/**
 * Something the console can open, by the type Core records it under (the audit log's target
 * types) and its ID.
 */
export interface EntityRef {
  type: string;
  id: string | null;
}

/**
 * Where an object opens: its own page, or the panel over its list (`?open=`). The types without a
 * page of their own open the page that holds them. `null` when the console has nowhere to show it.
 */
export function entityHref(slug: string, { type, id }: EntityRef): string | null {
  switch (type) {
    case 'member':
      return id ? memberPath(slug, id) : null;
    case 'voucher':
      return id ? voucherPath(slug, id) : null;
    case 'campaign':
      return id ? campaignPath(slug, id) : null;
    case 'transaction':
      return id
        ? `${organizationPath(slug, 'transactions')}${evidenceSearch({ kind: 'transaction', transactionId: id })}`
        : null;
    case 'api_key':
    case 'sandbox':
      return organizationPath(slug, 'api-keys');
    case 'webhook_endpoint':
    case 'webhook_delivery':
      return organizationPath(slug, 'webhooks');
    case 'export':
    case 'export_job':
      return organizationPath(slug, 'exports');
    case 'license':
    case 'payment_transfer':
      return billingPath(slug);
    case 'refund_policy':
      return refundPolicyPath(slug);
    case 'invitation':
      return organizationPath(slug, 'team');
    case 'organization':
      return organizationPath(slug, 'settings');
    default:
      return null;
  }
}

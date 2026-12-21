/**
 * An organization's members as a System Admin reads them: labels for their status and for the
 * points history. No React here.
 */
import { t } from '@octap/shared/i18n';

const MEMBER_STATUSES = ['ACTIVE', 'BLOCKED'];
const TRANSACTION_TYPES = ['EARN', 'REDEEM', 'REVERSAL', 'EXPIRY', 'ADJUSTMENT', 'TRANSFER'];
const TRANSACTION_STATUSES = ['PENDING', 'AWAITING_BUDGET', 'CONFIRMED', 'FAILED', 'REVERSED'];

/** `SOME_CODE` → "Some code", for a code this build doesn't know. */
function words(code: string): string {
  const text = code.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Active" or "Blocked". */
export const memberStatusLabel = (status: string) =>
  MEMBER_STATUSES.includes(status) ? t(`partners.memberStatus.${status}`) : words(status);

/** "Earn", "Redeem", "Reversal"… */
export const transactionTypeLabel = (type: string) =>
  TRANSACTION_TYPES.includes(type) ? t(`partners.transactionType.${type}`) : words(type);

/** "Confirmed", "Waiting for budget"… */
export const transactionStatusLabel = (status: string) =>
  TRANSACTION_STATUSES.includes(status) ? t(`partners.transactionStatus.${status}`) : words(status);

/** The badge colour of a transaction's status. */
export function transactionStatusTone(status: string): string {
  if (status === 'CONFIRMED') return 'badge-success';
  if (status === 'FAILED') return 'badge-error';
  if (status === 'REVERSED') return 'badge-ghost';
  return 'badge-warning';
}

/** The filters Core takes, without empty ones: a blank search or "any status" sends nothing. */
export function memberFilters(
  q: string,
  status: string,
): { q?: string; status?: 'ACTIVE' | 'BLOCKED' } {
  const query = q.trim();
  return {
    ...(query ? { q: query } : {}),
    ...(status === 'ACTIVE' || status === 'BLOCKED' ? { status } : {}),
  };
}

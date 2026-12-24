/**
 * Trace and disputes as a System Admin reads them, read only: the link to one key's trace, and
 * labels for its steps and for a dispute. No React here.
 */
import type { ConsoleDispute, TraceStep } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** The partner's Trace tab with `key` traced. */
export const partnerTracePath = (organizationId: string, key: string) =>
  `/partners/${organizationId}/trace?${new URLSearchParams({ key })}`;

/** As long as Core takes. */
export const TRACE_KEY_MAX = 200;

/** `SOME_CODE` → "Some code", for a code this build doesn't know. */
function words(code: string): string {
  const text = code.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const STEPS: TraceStep[] = [
  'earn',
  'redeem',
  'reversal',
  'transfer',
  'expiry',
  'adjustment',
  'claim',
  'grant',
  'use',
  'refund',
];

/** "Points earned", "Voucher used"… */
export const traceStepLabel = (step: string) =>
  (STEPS as string[]).includes(step) ? t(`partners.trace.steps.${step}`) : words(step);

/** Why a step has no API call, in words. */
export const requestAbsentLabel = (code: string) =>
  ['CONSOLE', 'MCP', 'PORTAL', 'WORKER', 'EXPIRED', 'NOT_LOGGED'].includes(code)
    ? t(`partners.trace.noCall.${code}`)
    : t('partners.trace.noCall.NOT_LOGGED');

/** Why a step isn't in a daily record, in words. */
export const sealAbsentLabel = (code: string) =>
  ['NOT_CONFIRMED', 'NOT_IN_LEDGER', 'NOT_SEALED_YET'].includes(code)
    ? t(`partners.trace.notKept.${code}`)
    : words(code);

/** "Delivered", "Pending" or "Failed" for a webhook delivery. */
export const deliveryStatusLabel = (status: string) =>
  ['DELIVERED', 'PENDING', 'DEAD_LETTER'].includes(status)
    ? t(`partners.trace.delivery.${status}`)
    : words(status);

/* ---------------------------------------------------------------- Disputes */

export type DisputeList = 'OPEN' | 'CLOSED';

/** "Didn't earn points", "Order returned"… */
export const disputeKindLabel = (kind: string) =>
  ['NOT_CREDITED', 'RETURNED', 'VOUCHER_BROKEN', 'NOT_ME'].includes(kind)
    ? t(`partners.disputes.kinds.${kind}`)
    : words(kind);

/** "Open", "Rejected" or "Resolved". */
export const disputeStatusLabel = (status: string) =>
  ['OPEN', 'REJECTED', 'RESOLVED'].includes(status)
    ? t(`partners.disputes.status.${status}`)
    : words(status);

export function disputeStatusTone(status: string): string {
  if (status === 'OPEN') return 'badge-warning';
  if (status === 'RESOLVED') return 'badge-success';
  return 'badge-ghost';
}

/** How a closed dispute ended: the fix made, or the reason it was rejected. Null while open. */
export function disputeOutcome(
  dispute: Pick<ConsoleDispute, 'status' | 'resolution' | 'rejectReason'>,
): string | null {
  if (dispute.status === 'REJECTED')
    return dispute.rejectReason
      ? t(`partners.disputes.rejectReasons.${dispute.rejectReason}`, {
          defaultValue: words(dispute.rejectReason),
        })
      : t('partners.disputes.rejected');
  if (dispute.status === 'RESOLVED')
    return dispute.resolution
      ? t(`partners.disputes.resolutions.${dispute.resolution}`, {
          defaultValue: words(dispute.resolution),
        })
      : t('partners.disputes.resolved');
  return null;
}

/**
 * The key that traces what a dispute is about: the voucher copy, else the transaction it points
 * at, else the one its fix made. Null when it points at nothing (points never earned, not fixed).
 */
export const disputeTraceKey = (
  dispute: Pick<ConsoleDispute, 'voucherOwnershipId' | 'transactionId' | 'resultTransactionId'>,
): string | null =>
  dispute.voucherOwnershipId ?? dispute.transactionId ?? dispute.resultTransactionId ?? null;

/** Whole days since `iso`, at least 0. */
export const daysSince = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));

/**
 * Members' disputes about their points or vouchers (role gaps, Hiếu 2026-12-21). A member reports
 * one on the member portal; the Owner and Business Developers answer it here. Either may reject it
 * with a reason or mark it handled outside OctaP; only the Owner fixes it in OctaP (reverse, reissue,
 * add the points), each with a code from their email. Plain functions with no React, so `node --test`
 * can check them.
 */
import type { ConsoleDispute, DisputeKind } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';
import {
  DISPUTE_REJECT_REASONS,
  DISPUTE_REJECT_REASONS_BY_KIND,
  DISPUTE_REJECT_REASONS_SHOWN,
  disputeRejectReasonLabel,
  type DisputeRejectReason,
} from '@/utils/reasons';

export type Dispute = ConsoleDispute;

/** The inbox's two lists, as `?status=`. */
export type DisputeList = 'OPEN' | 'CLOSED';
export const readDisputeList = (value: string | null | undefined): DisputeList =>
  value?.toUpperCase() === 'CLOSED' ? 'CLOSED' : 'OPEN';

const KIND_LABELS: Record<DisputeKind, () => string> = {
  NOT_CREDITED: () => t('disputes.kinds.NOT_CREDITED'),
  RETURNED: () => t('disputes.kinds.RETURNED'),
  VOUCHER_BROKEN: () => t('disputes.kinds.VOUCHER_BROKEN'),
  NOT_ME: () => t('disputes.kinds.NOT_ME'),
};

/** "Didn't earn points" for `NOT_CREDITED`; a kind a newer Core adds reads as its code. */
export const disputeKindLabel = (kind: string) =>
  KIND_LABELS[kind as DisputeKind]?.() ?? kind.replaceAll('_', ' ').toLowerCase();

/** What the Owner can do in OctaP about one dispute, besides rejecting it or marking it handled. */
export type DisputeFix = 'reverse' | 'reissue' | 'credit';

/**
 * The fix a dispute takes, by its kind and what it points at: a reversal of the line (an order
 * returned, or a spend the member didn't make), a new copy of the voucher (one that didn't work, or
 * a use the member didn't make), or an earn for the order (points not earned). Null when it points
 * at nothing Core can fix.
 */
export function disputeFix(
  dispute: Pick<Dispute, 'kind' | 'transactionId' | 'voucherOwnershipId'>,
): DisputeFix | null {
  switch (dispute.kind) {
    case 'NOT_CREDITED':
      return 'credit';
    case 'RETURNED':
      return dispute.transactionId ? 'reverse' : null;
    case 'VOUCHER_BROKEN':
      return dispute.voucherOwnershipId ? 'reissue' : null;
    case 'NOT_ME':
      return dispute.transactionId ? 'reverse' : dispute.voucherOwnershipId ? 'reissue' : null;
    default:
      return null;
  }
}

type Waiting = Pick<Dispute, 'status' | 'resultTransactionId' | 'resultTransactionStatus'> &
  Partial<Pick<Dispute, 'kind' | 'orderEarn'>>;

const onItsWay = (status: string | null | undefined) =>
  status === 'PENDING' || status === 'AWAITING_BUDGET';

/**
 * A not-credited dispute whose points are on their way (pending, or waiting for budget), sent from
 * the dispute or by the store for this member: it closes itself once they are confirmed, and Core
 * refuses a reject or a resolve meanwhile.
 */
export const waitingForPoints = (dispute: Waiting) =>
  dispute.status === 'OPEN' &&
  ((!!dispute.resultTransactionId && onItsWay(dispute.resultTransactionStatus)) ||
    (dispute.kind === 'NOT_CREDITED' &&
      !!dispute.orderEarn?.sameMember &&
      onItsWay(dispute.orderEarn.status)));

/** An add-points dispute whose earn failed: nothing was added, and it can be answered again. */
export const pointsFailed = (dispute: Waiting) =>
  dispute.status === 'OPEN' &&
  !!dispute.resultTransactionId &&
  dispute.resultTransactionStatus === 'FAILED';

/**
 * A not-credited dispute whose order number already earned for another member (the cashier scanned
 * the wrong one): one earn per order, so Add points can't help.
 */
export const orderHeldByOther = (dispute: Pick<Dispute, 'kind' | 'orderEarn'>) =>
  dispute.kind === 'NOT_CREDITED' && !!dispute.orderEarn && !dispute.orderEarn.sameMember;

/** The actions a dispute offers to the signed-in person. */
export interface DisputeActions {
  reject: boolean;
  resolve: boolean;
  fix: DisputeFix | null;
  /** A Business Developer looking at one only an Owner can fix in OctaP. */
  ownerCanFix: DisputeFix | null;
}

export function disputeActions(dispute: Dispute, owner: boolean): DisputeActions {
  if (dispute.status !== 'OPEN' || waitingForPoints(dispute))
    return { reject: false, resolve: false, fix: null, ownerCanFix: null };
  // An order that already earned (for anyone; Core sends only earns that didn't fail) earns once.
  const fix = dispute.kind === 'NOT_CREDITED' && dispute.orderEarn ? null : disputeFix(dispute);
  return { reject: true, resolve: true, fix: owner ? fix : null, ownerCanFix: owner ? null : fix };
}

/** The reject reasons that fit the dispute's kind; all of them for a kind a newer Core adds. */
export const rejectReasonsFor = (kind: string): readonly DisputeRejectReason[] =>
  DISPUTE_REJECT_REASONS_BY_KIND[kind] ?? DISPUTE_REJECT_REASONS;

const DAY_MS = 86_400_000;

/**
 * How long an open dispute has waited, in words ("Open today", "Open for 3 days"), so none sits
 * unanswered unnoticed; null once it is closed. Whole days since it was filed.
 */
export function openFor(
  dispute: Pick<Dispute, 'status' | 'createdAt'>,
  now = Date.now(),
): { label: string; days: number } | null {
  if (dispute.status !== 'OPEN') return null;
  const days = Math.max(0, Math.floor((now - Date.parse(dispute.createdAt)) / DAY_MS));
  return {
    days,
    label:
      days === 0 ? t('disputes.card.openToday') : t('disputes.card.openForDays', { count: days }),
  };
}

/** An open dispute waiting this many days reads as overdue. */
export const OVERDUE_DISPUTE_DAYS = 7;

/** Where a dispute stands, in a word or two, with the badge tone. */
export function disputeState(dispute: Dispute): { label: string; tone: string } {
  if (waitingForPoints(dispute))
    return { label: t('disputes.state.pointsSent'), tone: 'badge-info' };
  if (pointsFailed(dispute))
    return { label: t('disputes.state.pointsFailed'), tone: 'badge-error' };
  if (dispute.status === 'OPEN') return { label: t('disputes.state.open'), tone: 'badge-warning' };
  if (dispute.status === 'REJECTED')
    return { label: t('disputes.state.rejected'), tone: 'badge-error' };
  switch (dispute.resolution) {
    case 'REVERSED':
      return { label: t('disputes.state.reversed'), tone: 'badge-success' };
    case 'REISSUED':
      return { label: t('disputes.state.reissued'), tone: 'badge-success' };
    case 'CREDITED':
      return { label: t('disputes.state.credited'), tone: 'badge-success' };
    default:
      return { label: t('disputes.state.handled'), tone: 'badge-success' };
  }
}

/** Whether the member reads this reject reason; the others read one general sentence. */
export const memberReadsReason = (code: DisputeRejectReason) =>
  DISPUTE_REJECT_REASONS_SHOWN.includes(code);

/** A rejected dispute's reason for the business, with a word on whether the member reads it. */
export function rejectedLine(dispute: Pick<Dispute, 'rejectReason'>): string | null {
  if (!dispute.rejectReason) return null;
  const label = disputeRejectReasonLabel(dispute.rejectReason);
  return memberReadsReason(dispute.rejectReason)
    ? label
    : t('disputes.reject.notShown', { reason: label });
}

/**
 * The amount for "Add points for this order", typed in whole ₫, or null when it isn't one: digits,
 * grouped in threes with spaces, commas or dots ("1.250.000") as Vietnamese Owners type it.
 */
export function readPurchaseAmount(text: string): number | null {
  const spaced = text.trim().replace(/\s/g, '');
  const grouped = /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(spaced);
  const cleaned = grouped ? spaced.replace(/[.,]/g, '') : spaced;
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

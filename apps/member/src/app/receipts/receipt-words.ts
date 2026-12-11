import type { ReceiptStep, ReceiptVoucherStatus } from '@octap/internal-sdk';
import type { Receipt, VoucherReceipt } from '@/services/receipts.service';

/**
 * The receipt in plain words. A customer reads these, so no ledger vocabulary (digest, object,
 * on-chain) appears here: that stays under "Technical details".
 */

const numbers = new Intl.NumberFormat('en-US');
const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const when = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
});
const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export const points = (amount: number) =>
  `${numbers.format(amount)} ${amount === 1 ? 'point' : 'points'}`;

/** "8 Dec, 14:32", in Vietnam's time. */
export const formatWhen = (iso: string) => when.format(new Date(iso));
export const formatDay = (iso: string) => day.format(new Date(iso));

export const stepsOf = (receipt: Receipt): ReceiptStep[] =>
  receipt.kind === 'VOUCHER' ? receipt.steps : [receipt.step];

/** What happened, one sentence per step. */
export function stepSentence(step: ReceiptStep, shop: string): string {
  const amount = step.points === null ? null : points(step.points);
  switch (step.kind) {
    case 'VOUCHER_CLAIMED':
      return amount ? `You got this voucher for ${amount}` : 'You got this voucher';
    case 'VOUCHER_GRANTED':
      return `${shop} gave you this voucher`;
    case 'VOUCHER_USED':
      return 'You used this voucher';
    case 'VOUCHER_CANCELLED':
      return amount
        ? `${shop} cancelled this voucher and gave back ${amount}`
        : `${shop} cancelled this voucher`;
    case 'POINTS_EARNED':
      return amount ? `You earned ${amount} at ${shop}` : `You earned points at ${shop}`;
    case 'POINTS_SPENT':
      return amount ? `You spent ${amount} at ${shop}` : `You spent points at ${shop}`;
    case 'POINTS_TAKEN_BACK':
      return amount ? `${shop} took back ${amount}` : `${shop} took back points`;
    case 'POINTS_RETURNED':
      return amount ? `${shop} gave back ${amount}` : `${shop} gave back points`;
    case 'POINTS_EXPIRED':
      return amount ? `${amount} expired` : 'Points expired';
    case 'POINTS_ADJUSTED':
      return amount ? `${shop} adjusted your points by ${amount}` : `${shop} adjusted your points`;
    case 'POINTS_SPENT_UNPREPARED':
      return amount
        ? `${amount} left your account without OctaP preparing it`
        : 'Points left your account without OctaP preparing it';
    case 'POINTS_RETURNED_BY_OCTAP':
      return amount ? `OctaP gave back ${amount}` : 'OctaP gave back your points';
  }
}

/** The headline of a points receipt: "+400 points at Sáng Coffee". */
export function transactionHeadline(step: ReceiptStep, shop: string): string {
  const incoming = ['POINTS_EARNED', 'POINTS_RETURNED'].includes(step.kind);
  const sign = incoming ? '+' : '−';
  return step.points === null
    ? stepSentence(step, shop)
    : `${sign}${points(step.points)} at ${shop}`;
}

/** Who approved the step, truthfully: never "you" for what the shop did. */
export function signerSentence(step: ReceiptStep, shop: string): string {
  if (step.signedBy === 'CUSTOMER') return 'You approved this from your own account.';
  if (step.signedBy === 'OCTAP_FOR_BUSINESS') return `Approved for ${shop} by OctaP.`;
  return 'Applied automatically when the points reached their end date.';
}

export type RecordState = 'recorded' | 'recording' | 'failed' | 'none';

/** One state for the whole receipt: any step that failed or is still on its way decides it. */
export function recordState(receipt: Receipt): RecordState {
  const ledgers = stepsOf(receipt).flatMap((step) => (step.ledger ? [step.ledger] : []));
  if (ledgers.some((ledger) => ledger.status === 'FAILED')) return 'failed';
  if (ledgers.some((ledger) => ledger.status === 'PENDING')) return 'recording';
  return ledgers.length > 0 ? 'recorded' : 'none';
}

export const VOUCHER_STATUS: Record<ReceiptVoucherStatus, { label: string; stamp?: string }> = {
  // Claimed or given, or being used, and not confirmed yet.
  ISSUING: { label: 'Verifying…' },
  AVAILABLE: { label: 'Ready to use' },
  IN_USE: { label: 'Verifying…' },
  USED: { label: 'Used', stamp: 'Used' },
  EXPIRED: { label: 'Expired', stamp: 'Expired' },
  CANCELLED: { label: 'Cancelled', stamp: 'Cancelled' },
};

/** What the voucher gives, from its discount: "20% off", "50.000 ₫ off", "A free item". */
export function benefitOf(voucher: VoucherReceipt): string | undefined {
  const { discountType, discountValue } = voucher.voucher;
  if (discountType === 'PERCENTAGE' && discountValue !== null) return `${discountValue}% off`;
  if (discountType === 'FIXED_AMOUNT' && discountValue !== null)
    return `${vnd.format(discountValue)} off`;
  if (discountType === 'FREE_ITEM') return 'A free item';
  return undefined;
}

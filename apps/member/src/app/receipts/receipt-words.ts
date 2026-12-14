import type { ReceiptStep, ReceiptVoucherStatus } from '@octap/internal-sdk';
import type { Receipt, VoucherReceipt } from '@/services/receipts.service';
import { dateFormat, fmt, numberFormat, t } from '@octap/shared/i18n';

/**
 * The receipt in plain words. A customer reads these, so no ledger vocabulary (digest, object,
 * on-chain) appears here: that stays under "Technical details".
 */

// Vietnam's time, in the page's language; money in đồng either way.
const VIETNAM = 'Asia/Ho_Chi_Minh';

export const points = (amount: number) =>
  t('receipts.words.points', { count: amount, amount: numberFormat().format(amount) });

/** "8 Dec, 14:32", in Vietnam's time. */
export const formatWhen = (iso: string) =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: VIETNAM,
  }).format(new Date(iso));
export const formatDay = (iso: string) =>
  dateFormat({ day: 'numeric', month: 'short', year: 'numeric', timeZone: VIETNAM }).format(
    new Date(iso),
  );

export const stepsOf = (receipt: Receipt): ReceiptStep[] =>
  receipt.kind === 'VOUCHER' ? receipt.steps : [receipt.step];

/** What happened, one sentence per step. */
export function stepSentence(step: ReceiptStep, shop: string): string {
  const amount = step.points === null ? null : points(step.points);
  switch (step.kind) {
    case 'VOUCHER_CLAIMED':
      return amount ? t('receipts.words.claimedFor', { amount }) : t('receipts.words.claimed');
    case 'VOUCHER_GRANTED':
      return t('receipts.words.granted', { shop });
    case 'VOUCHER_USED':
      return t('receipts.words.used');
    case 'VOUCHER_CANCELLED':
      return amount
        ? t('receipts.words.cancelledGaveBack', { shop, amount })
        : t('receipts.words.cancelled', { shop });
    case 'POINTS_EARNED':
      return amount
        ? t('receipts.words.earned', { amount, shop })
        : t('receipts.words.earnedPoints', { shop });
    case 'POINTS_SPENT':
      return amount
        ? t('receipts.words.spent', { amount, shop })
        : t('receipts.words.spentPoints', { shop });
    case 'POINTS_TAKEN_BACK':
      return amount
        ? t('receipts.words.tookBack', { shop, amount })
        : t('receipts.words.tookBackPoints', { shop });
    case 'POINTS_RETURNED':
      return amount
        ? t('receipts.words.gaveBack', { shop, amount })
        : t('receipts.words.gaveBackPoints', { shop });
    case 'POINTS_EXPIRED':
      return amount ? t('receipts.words.expired', { amount }) : t('receipts.words.pointsExpired');
    case 'POINTS_ADJUSTED':
      return amount
        ? t('receipts.words.adjustedBy', { shop, amount })
        : t('receipts.words.adjusted', { shop });
    case 'POINTS_SPENT_UNPREPARED':
      return amount
        ? t('receipts.words.spentUnprepared', { amount })
        : t('receipts.words.spentUnpreparedPoints');
    case 'POINTS_RETURNED_BY_OCTAP':
      return amount
        ? t('receipts.words.returnedByOctap', { amount })
        : t('receipts.words.returnedByOctapPoints');
  }
}

/**
 * Who to thank or ask about a step, when it isn't the shop: points spent outside OctaP, and OctaP
 * giving them back, are OctaP's doing. Null for every other step.
 */
export function octapStepNote(step: ReceiptStep): string | null {
  if (step.kind === 'POINTS_SPENT_UNPREPARED') return t('receipts.words.noteSpentUnprepared');
  if (step.kind === 'POINTS_RETURNED_BY_OCTAP') return t('receipts.words.noteReturnedByOctap');
  return null;
}

/** The headline of a points receipt: "+400 points at Sáng Coffee". */
export function transactionHeadline(step: ReceiptStep, shop: string): string {
  const incoming = ['POINTS_EARNED', 'POINTS_RETURNED', 'POINTS_RETURNED_BY_OCTAP'].includes(
    step.kind,
  );
  const sign = incoming ? '+' : '−';
  if (step.points === null) return stepSentence(step, shop);
  const amount = `${sign}${points(step.points)}`;
  // Spent outside OctaP, not at the shop: "−1.200 points at {shop}" would say otherwise.
  return step.kind === 'POINTS_SPENT_UNPREPARED'
    ? t('receipts.words.headlineOutsideOctap', { amount })
    : t('receipts.words.headline', { amount, shop });
}

/** Who approved the step, truthfully: never "you" for what the shop did. */
export function signerSentence(step: ReceiptStep, shop: string): string {
  // Core signs these as CUSTOMER and OCTAP_FOR_BUSINESS: the generic lines below would be wrong.
  if (step.kind === 'POINTS_SPENT_UNPREPARED') return t('receipts.words.signedUnprepared');
  if (step.kind === 'POINTS_RETURNED_BY_OCTAP') return t('receipts.words.signedReturnedByOctap');
  if (step.signedBy === 'CUSTOMER') return t('receipts.words.signedByYou');
  if (step.signedBy === 'OCTAP_FOR_BUSINESS') return t('receipts.words.signedByOctap', { shop });
  return t('receipts.words.signedAutomatically');
}

export type RecordState = 'recorded' | 'recording' | 'failed' | 'none';

/** One state for the whole receipt: any step that failed or is still on its way decides it. */
export function recordState(receipt: Receipt): RecordState {
  const ledgers = stepsOf(receipt).flatMap((step) => (step.ledger ? [step.ledger] : []));
  if (ledgers.some((ledger) => ledger.status === 'FAILED')) return 'failed';
  if (ledgers.some((ledger) => ledger.status === 'PENDING')) return 'recording';
  return ledgers.length > 0 ? 'recorded' : 'none';
}

/** A voucher's status in words, with the stamp across a finished one. Read while rendering. */
export function voucherStatus(status: ReceiptVoucherStatus): { label: string; stamp?: string } {
  switch (status) {
    // Claimed or given, or being used, and not confirmed yet.
    case 'ISSUING':
    case 'IN_USE':
      return { label: t('receipts.words.verifying') };
    case 'AVAILABLE':
      return { label: t('receipts.words.readyToUse') };
    case 'USED':
      return { label: t('receipts.words.statusUsed'), stamp: t('receipts.words.statusUsed') };
    case 'EXPIRED':
      return { label: t('receipts.words.statusExpired'), stamp: t('receipts.words.statusExpired') };
    case 'CANCELLED':
      return {
        label: t('receipts.words.statusCancelled'),
        stamp: t('receipts.words.statusCancelled'),
      };
  }
}

/** What the voucher gives, from its discount: "20% off", "50.000 ₫ off", "A free item". */
export function benefitOf(voucher: VoucherReceipt): string | undefined {
  const { discountType, discountValue } = voucher.voucher;
  if (discountType === 'PERCENTAGE' && discountValue !== null)
    return t('receipts.words.percentOff', { value: discountValue });
  if (discountType === 'FIXED_AMOUNT' && discountValue !== null)
    return t('receipts.words.amountOff', { amount: fmt.vnd(Number(discountValue)) });
  if (discountType === 'FREE_ITEM') return t('receipts.words.freeItem');
  return undefined;
}

/**
 * A shop name at the end of a sentence: "Thread & Co." already ends in a full stop, so the
 * sentence's own one would make it "Thread & Co..".
 */
export const atSentenceEnd = (name: string) => name.replace(/\.+$/, '');

/** `SANG20-…9F2A`: enough to read out to staff, without spelling the whole number. */
export function shortSerial(serial: string): string {
  const upper = serial.toUpperCase();
  const cut = upper.lastIndexOf('-');
  return cut < 0 ? upper : `${upper.slice(0, cut)}-…${upper.slice(-4)}`;
}

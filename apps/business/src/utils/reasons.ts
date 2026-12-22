/**
 * Reasons picked from a list, as Core takes them (`@octap/contracts` reasons.ts and disputes.ts): a
 * code and a note of at most 500 characters, which `OTHER` needs. Labels and checks; no React, so
 * `node --test` can check them.
 */
import { t } from '@octap/shared/i18n';

/** The longest note Core takes (`REASON_NOTE_MAX_LENGTH`). */
export const REASON_NOTE_MAX_LENGTH = 500;

/** Why the business reverses one of its transactions (`REVERSAL_REASONS`). */
export const REVERSAL_REASONS = [
  'CUSTOMER_RETURN',
  'ORDER_CANCELLED',
  'WRONG_ORDER',
  'OTHER',
] as const;
export type ReversalReason = (typeof REVERSAL_REASONS)[number];

/** Why the business rejects a member's dispute (`DISPUTE_REJECT_REASONS`). */
export const DISPUTE_REJECT_REASONS = [
  'ORDER_NOT_FOUND',
  'ALREADY_CREDITED',
  'AGAINST_TERMS',
  'SUSPECTED_FRAUD',
  'OTHER',
] as const;
export type DisputeRejectReason = (typeof DISPUTE_REJECT_REASONS)[number];

/**
 * The reject reasons that fit each kind (`DISPUTE_REJECT_REASONS_BY_KIND`): "order not found" only for
 * a purchase, "already earned" only for one that earned nothing. Core refuses another.
 */
export const DISPUTE_REJECT_REASONS_BY_KIND: Record<string, readonly DisputeRejectReason[]> = {
  NOT_CREDITED: [
    'ORDER_NOT_FOUND',
    'ALREADY_CREDITED',
    'AGAINST_TERMS',
    'SUSPECTED_FRAUD',
    'OTHER',
  ],
  RETURNED: ['ORDER_NOT_FOUND', 'AGAINST_TERMS', 'SUSPECTED_FRAUD', 'OTHER'],
  VOUCHER_BROKEN: ['AGAINST_TERMS', 'SUSPECTED_FRAUD', 'OTHER'],
  NOT_ME: ['AGAINST_TERMS', 'SUSPECTED_FRAUD', 'OTHER'],
};

/** The reject reasons the member reads (`DISPUTE_REJECT_REASONS_SHOWN`); the rest read as one sentence. */
export const DISPUTE_REJECT_REASONS_SHOWN: readonly DisputeRejectReason[] = [
  'ORDER_NOT_FOUND',
  'ALREADY_CREDITED',
  'AGAINST_TERMS',
];

/** Why a System Admin rejected a change request (`CHANGE_REQUEST_REJECT_REASONS`). */
export const REVIEW_REASONS = [
  'DOCUMENTS_MISMATCH',
  'INCOMPLETE',
  'AGAINST_RULES',
  'SUSPECTED_FRAUD',
  'OTHER',
] as const;
export type ReviewReason = (typeof REVIEW_REASONS)[number];

/** `SOME_CODE` → "Some code", for a code a newer Core sends that this console doesn't know. */
function words(code: string): string {
  const text = code.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const known = (codes: readonly string[], code: string) => codes.includes(code);

/** "Order returned" for `CUSTOMER_RETURN`. */
export const reversalReasonLabel = (code: string): string =>
  known(REVERSAL_REASONS, code) ? t(`common.reasons.reversal.${code}`) : words(code);

/** "Order not found" for `ORDER_NOT_FOUND`. */
export const disputeRejectReasonLabel = (code: string): string =>
  known(DISPUTE_REJECT_REASONS, code) ? t(`common.reasons.disputeReject.${code}`) : words(code);

/** "Documents don't match" for `DOCUMENTS_MISMATCH`. */
export const reviewReasonLabel = (code: string): string =>
  known(REVIEW_REASONS, code) ? t(`common.reasons.review.${code}`) : words(code);

/**
 * What stops a reason from being sent, in words, or null when Core will take it: a code must be
 * picked, `OTHER` needs a note, and the note is at most 500 characters once trimmed.
 */
export function reasonProblem(code: string | null | undefined, note: string): string | null {
  const trimmed = note.trim();
  if (!code) return t('common.reasons.pickAReason');
  if (trimmed.length > REASON_NOTE_MAX_LENGTH)
    return t('common.reasons.noteTooLong', { max: REASON_NOTE_MAX_LENGTH });
  if (code === 'OTHER' && !trimmed) return t('common.reasons.otherNeedsNote');
  return null;
}

/** The reason as Core takes it: the code, and the note only when one was typed. */
export function reasonBody<C extends string>(
  code: C,
  note: string,
): { reasonCode: C; note?: string } {
  const trimmed = note.trim();
  return trimmed ? { reasonCode: code, note: trimmed } : { reasonCode: code };
}

/** A fresh key for one dialog: sending the same change twice (a retry, a double click) does it once. */
export const newIdempotencyKey = () => crypto.randomUUID();

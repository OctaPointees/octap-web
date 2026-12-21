/**
 * Reversing one transaction from the console (role gaps, Hiếu 2026-12-21): the Owner alone, with a
 * code from their email, a reason from a list and a note. A whole earn or redemption, once. Points a
 * member already spent aren't taken back. Plain functions with no React, so `node --test` can check
 * them.
 */
import type { ConsoleLedgerReverseInput } from '@octap/internal-sdk';
import { newIdempotencyKey, reasonBody, reasonProblem, type ReversalReason } from '@/utils/reasons';

/**
 * Whether the Owner gets a Reverse button on a transaction: a confirmed earn or redemption on the
 * live ledger. Core checks the rest (already reversed, an earn of 0 points) and says so.
 */
export function canReverse(
  transaction: { transactionType: string; status: string; isSandbox?: boolean },
  owner: boolean,
): boolean {
  return (
    owner &&
    !transaction.isSandbox &&
    transaction.status === 'CONFIRMED' &&
    (transaction.transactionType === 'EARN' || transaction.transactionType === 'REDEEM')
  );
}

/** What the reverse dialog sends, or the problem to fix first. */
export function reverseBody(
  reasonCode: ReversalReason | null,
  note: string,
  idempotencyKey: string = newIdempotencyKey(),
): { body: ConsoleLedgerReverseInput } | { problem: string } {
  const problem = reasonProblem(reasonCode, note);
  if (problem || !reasonCode) return { problem: problem ?? '' };
  return { body: { idempotencyKey, ...reasonBody(reasonCode, note) } };
}

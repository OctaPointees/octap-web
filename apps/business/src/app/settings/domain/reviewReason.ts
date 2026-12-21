/**
 * Why a System Admin rejected a change request (role gaps, Hiếu 2026-12-21): a reason from a list
 * and a note. Core sends the reason's code when the Owner may read it (`reviewReasonCode`) and its
 * words with the note in `reviewReason` ("Some details are missing: <note>"). An internal reason
 * comes with no code and one plain sentence. Plain functions with no React, so `node --test` can
 * check them.
 */
import { reviewReasonLabel, type ReviewReason } from '@/utils/reasons';

/** The English words Core puts before the note, by reason (`CHANGE_REQUEST_REJECT_TEXT` in Core). */
const CORE_WORDS: Record<ReviewReason, string> = {
  DOCUMENTS_MISMATCH: "The documents don't match the details",
  INCOMPLETE: 'Some details are missing',
  AGAINST_RULES: "OctaP's rules don't allow this change",
  SUSPECTED_FRAUD: "The request doesn't meet OctaP's requirements",
  OTHER: 'Other',
};

/** A reviewed request's reason as the console shows it: the reason in the page's language, then the note. */
export interface ReviewReasonParts {
  /** The picked reason, translated; null when Core sent none. */
  reason: string | null;
  /** The System Admin's note, or Core's words when there is no code; null when there is nothing more. */
  note: string | null;
}

export function reviewReasonParts(request: {
  status: string;
  reviewReason: string | null;
  reviewReasonCode?: string | null;
}): ReviewReasonParts {
  const text = request.reviewReason?.trim() || null;
  const code = request.status === 'REJECTED' ? request.reviewReasonCode : null;
  if (!code) return { reason: null, note: text };
  const words = CORE_WORDS[code as ReviewReason];
  const note =
    !text || text === words
      ? null
      : words && text.startsWith(`${words}: `)
        ? text.slice(words.length + 2).trim() || null
        : text;
  return { reason: reviewReasonLabel(code), note };
}

/**
 * Reasons a System Admin picks from a list, as Core takes them (`@octap/contracts` reasons.ts): a
 * code and a note, at most 500 characters, which `OTHER` needs. Labels and checks; no React.
 */
import { t } from '@octap/shared/i18n';

/** The longest note Core takes (`REASON_NOTE_MAX_LENGTH`). */
export const REASON_NOTE_MAX_LENGTH = 500;

/** Why a System Admin blocks one API key (`API_KEY_BLOCK_REASONS`). */
export const API_KEY_BLOCK_REASONS = [
  'KEY_EXPOSED',
  'UNUSUAL_TRAFFIC',
  'TERMS_VIOLATION',
  'OTHER',
] as const;
export type ApiKeyBlockReason = (typeof API_KEY_BLOCK_REASONS)[number];

/** The block reason the organization is told (`API_KEY_BLOCK_REASONS_SHOWN`); the others stay OctaP's. */
export const API_KEY_BLOCK_REASONS_SHOWN: readonly ApiKeyBlockReason[] = ['KEY_EXPOSED'];

/** Why a System Admin rejects a change request (`CHANGE_REQUEST_REJECT_REASONS`). */
export const CHANGE_REQUEST_REJECT_REASONS = [
  'DOCUMENTS_MISMATCH',
  'INCOMPLETE',
  'AGAINST_RULES',
  'SUSPECTED_FRAUD',
  'OTHER',
] as const;
export type ChangeRequestRejectReason = (typeof CHANGE_REQUEST_REJECT_REASONS)[number];

/** The reject reason the Owner is not told: they read one general sentence, and not the note. */
export const CHANGE_REQUEST_REJECT_REASONS_HIDDEN: readonly ChangeRequestRejectReason[] = [
  'SUSPECTED_FRAUD',
];

/** "Key exposed" for `KEY_EXPOSED`; an unknown code reads as its words. */
export function apiKeyBlockReasonLabel(code: string): string {
  return (API_KEY_BLOCK_REASONS as readonly string[]).includes(code)
    ? t(`common.reasons.apiKey.${code}`)
    : words(code);
}

/** "Documents don't match" for `DOCUMENTS_MISMATCH`; an unknown code reads as its words. */
export function rejectReasonLabel(code: string): string {
  return (CHANGE_REQUEST_REJECT_REASONS as readonly string[]).includes(code)
    ? t(`common.reasons.reject.${code}`)
    : words(code);
}

/** `SOME_CODE` → "Some code". */
function words(code: string): string {
  const text = code.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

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

/** The body Core takes: the code, and the note only when one was written. */
export function reasonBody<C extends string>(
  code: C,
  note: string,
): { reasonCode: C; note?: string } {
  const trimmed = note.trim();
  return trimmed ? { reasonCode: code, note: trimmed } : { reasonCode: code };
}

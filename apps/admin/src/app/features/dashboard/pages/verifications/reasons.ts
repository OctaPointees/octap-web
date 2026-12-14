import { t } from '@octap/shared/i18n';

/** The eKYC service's reason codes (ekyc/README.md), and Core's own, as a System Admin reads them. */
const KNOWN = new Set([
  'challenge_invalid',
  'challenge_expired',
  'frames_mismatch',
  'no_face',
  'multiple_faces',
  'action_not_performed',
  'different_person_in_frames',
  'spoof_suspected',
  'face_mismatch',
  'national_id_mismatch',
  'face_match_uncertain',
  'portrait_not_found',
  'id_unreadable',
  'id_read_by_ocr_only',
  'id_sources_disagree',
  'id_expired',
  'name_mismatch',
  'name_unreadable',
  'not_legal_representative',
  'claim_conflict',
]);

export const isEkycReason = (code: string) => KNOWN.has(code);

/** A short name for the reason; an unknown code reads as words. */
export const reasonLabel = (code: string) =>
  KNOWN.has(code) ? t(`dashboard.ekycReasons.${code}.label`) : code.replaceAll('_', ' ');

/** What the System Admin should look at for it; null for an unknown code. */
export const reasonCheck = (code: string) =>
  KNOWN.has(code) ? t(`dashboard.ekycReasons.${code}.check`) : null;

import { consoleCredentials } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import type { ConsoleOnboardingVerificationStateResponse } from '@octap/internal-sdk';
import { scaledSize } from './photoSize';

export type OrganizationVerification = ConsoleOnboardingVerificationStateResponse;

/**
 * The consent wording's version shown here: Core's `IDENTITY_CONSENT_VERSION`. Change both together
 * when the wording in `organization.consents` changes, so people are asked again.
 */
export const CONSENT_VERSION = '2026-12-13';
export type ConsentPurpose = 'BIOMETRIC_CHECK' | 'REVIEW_PHOTOS' | 'CERTIFICATE';

/** What the person sends for one eKYC attempt. */
export interface VerificationPhotos {
  token: string;
  front: Blob;
  back: Blob;
  /** One photo per action of the challenge, in its order. */
  frames: Blob[];
  /** The owner's CCCD, for a household with none on file. */
  nationalId?: string;
}

/** Core's reasons from the eKYC service, in words the person can act on. */
const REASONS = [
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
];

/** What to do about a reason, or null for one Core added since. */
export const reasonFix = (reason: string) =>
  REASONS.includes(reason) ? t(`organization.verificationReasonFixes.${reason}`) : null;

export const reasonText = (reason: string) =>
  REASONS.includes(reason)
    ? t(`organization.verificationReasons.${reason}`)
    : reason.replaceAll('_', ' ');

/** The liveness actions, as the camera screen asks for them. */
const ACTIONS = ['neutral', 'turn_left', 'turn_right', 'eyes_closed', 'smile'];

export const actionText = (action: string) =>
  ACTIONS.includes(action)
    ? t(`organization.verificationActions.${action}`)
    : action.replaceAll('_', ' ');

/** What the person types from a company's business registration certificate, and the file. */
export interface CertificateUpload {
  file: File;
  taxId: string;
  representativeName: string;
  nationalId: string;
  /**
   * When the person is not the legal representative: the letter the representative signed, photos
   * of the representative's CCCD, and the letter's dates (`YYYY-MM-DD`).
   */
  authorization?: {
    letter: File;
    representativeFront: File;
    representativeBack: File;
    signedOn: string;
    expiresOn: string;
  };
}

/** Core's limit on an authorization letter's age: signed within this many days. */
export const AUTHORIZATION_LETTER_MAX_AGE_DAYS = 365;
/** Core's limit on how long a letter counts: at most this many months from signing. */
export const AUTHORIZATION_LETTER_MAX_VALIDITY_MONTHS = 12;

/**
 * The last expiry Core takes for a letter signed on `signedOn` (`YYYY-MM-DD`): 12 months later, the
 * same day of the month, or that month's last day. Empty for an empty date.
 */
export function latestExpiry(signedOn: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(signedOn)) return '';
  const [year, month, dayOfMonth] = signedOn.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + AUTHORIZATION_LETTER_MAX_VALIDITY_MONTHS, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(dayOfMonth, lastDay));
  return target.toISOString().slice(0, 10);
}

/** The file types Core takes for a certificate. */
export const CERTIFICATE_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';
/** Core's limit for a certificate file. */
export const MAX_CERTIFICATE_BYTES = 10 * 1024 * 1024;

/**
 * Sends one attempt to Core as `multipart/form-data`, which the SDK client (JSON only) can't send.
 * Throws an `Error` with Core's message when it refuses.
 */
export async function submitVerification({
  apiBaseUrl,
  token,
  organizationId,
  photos,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  photos: VerificationPhotos;
}): Promise<OrganizationVerification> {
  const form = new FormData();
  form.append('token', photos.token);
  form.append('front', photos.front, 'front.jpg');
  form.append('back', photos.back, 'back.jpg');
  photos.frames.forEach((frame, index) => form.append('frames', frame, `frame-${index}.jpg`));
  // The camera frames are taken from the video as it is, not the mirrored preview.
  form.append('mirrored', 'false');
  if (photos.nationalId) form.append('nationalId', photos.nationalId);
  return postForm({ apiBaseUrl, token, organizationId, path: 'verification/attempts', form });
}

/** Sends a company's certificate and what it says, as `multipart/form-data`. */
export async function uploadCertificate({
  apiBaseUrl,
  token,
  organizationId,
  certificate,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  certificate: CertificateUpload;
}): Promise<OrganizationVerification> {
  const form = new FormData();
  form.append('file', certificate.file, certificate.file.name);
  form.append('taxId', certificate.taxId);
  form.append('representativeName', certificate.representativeName);
  form.append('nationalId', certificate.nationalId);
  const authorization = certificate.authorization;
  if (authorization) {
    form.append('authorized', 'true');
    form.append('authorizationLetter', authorization.letter, authorization.letter.name);
    form.append(
      'representativeFront',
      authorization.representativeFront,
      'representative-front.jpg',
    );
    form.append('representativeBack', authorization.representativeBack, 'representative-back.jpg');
    form.append('authorizationSignedOn', authorization.signedOn);
    form.append('authorizationExpiresOn', authorization.expiresOn);
  }
  return postForm({
    apiBaseUrl,
    token,
    organizationId,
    path: 'verification/certificate',
    form,
    tooLarge: t('organization.certificateStep.theFileIsTooLarge'),
  });
}

async function postForm({
  apiBaseUrl,
  token,
  organizationId,
  path,
  form,
  tooLarge = t('organization.verificationPage.aPhotoIsTooLarge'),
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  path: string;
  form: FormData;
  tooLarge?: string;
}): Promise<OrganizationVerification> {
  const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
  const response = await fetch(
    `${base}/v1/console/organizations/${encodeURIComponent(organizationId)}/${path}`,
    {
      method: 'POST',
      cache: 'no-store',
      credentials: consoleCredentials(token).credentials,
      headers: { Accept: 'application/json', ...consoleCredentials(token).headers },
      body: form,
    },
  );
  const body = (await response.json().catch(() => null)) as
    (OrganizationVerification & { message?: unknown }) | null;
  if (!response.ok || !body) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    throw new Error(
      typeof message === 'string' && message
        ? message
        : response.status === 413
          ? tooLarge
          : t('organization.verificationPage.theVerificationCouldNotBeSent'),
    );
  }
  return body;
}

/**
 * A CCCD photo made small enough to send: a phone's 48-50 MP photo is over the 8 MB and 40 MP limits.
 * Redrawn as a JPEG with its longest side at most `PHOTO_MAX_SIDE`, upright as the photo's own
 * orientation says. One already that small is sent as it is.
 */
export async function downscalePhoto(file: File, quality = 0.9): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    if (width === bitmap.width && height === bitmap.height && file.size <= 8 * 1024 * 1024)
      return file;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error(t('organization.verificationPage.thePhotoCouldNotBeRead'))),
        'image/jpeg',
        quality,
      ),
    );
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

/** A JPEG of the video's current frame, as the camera sees it (not mirrored). */
export function captureFrame(video: HTMLVideoElement, quality = 0.9): Promise<Blob> {
  const canvas = document.createElement('canvas');
  // Large enough for the face checks, small enough to send quickly.
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error(t('organization.livenessCapture.thePhotoCouldNotBeTaken'))),
      'image/jpeg',
      quality,
    ),
  );
}

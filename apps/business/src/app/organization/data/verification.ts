import { consoleCredentials } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import type { ConsoleOnboardingVerificationStateResponse } from '@octap/internal-sdk';
import { photoNeedsRedraw, scaledSize } from './photoSize';

export type OrganizationVerification = ConsoleOnboardingVerificationStateResponse;

/**
 * The consent wording's version shown here: Core's `IDENTITY_CONSENT_VERSION`. Change both together
 * when the wording in `organization.consents` changes, so people are asked again.
 */
export const CONSENT_VERSION = '2026-12-21';
export type ConsentPurpose = 'BIOMETRIC_CHECK' | 'REVIEW_PHOTOS' | 'CERTIFICATE';

/** What the person sends for one eKYC attempt. */
export interface VerificationPhotos {
  token: string;
  front: Blob;
  back: Blob;
  /** One photo per action of the challenge, in its order. */
  frames: Blob[];
  /** The person's own CCCD: a household's with none on file, and always for a company (before its certificate). */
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
  // A company's certificate, read by OctaP's own OCR and compared with the person's eKYC.
  'certificate_unreadable',
  'tax_id_mismatch',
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

/**
 * Sends a company's business registration certificate, the file alone, as `multipart/form-data`.
 * Core has it read (OCR) and compares the tax ID and the legal representatives with the company and
 * the person's eKYC: the answer says whether it verified the company or counted a failed try.
 */
export async function uploadCertificate({
  apiBaseUrl,
  token,
  organizationId,
  file,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  file: File;
}): Promise<OrganizationVerification> {
  const form = new FormData();
  form.append('file', file, file.name);
  return postForm({
    apiBaseUrl,
    token,
    organizationId,
    path: 'verification/certificate',
    form,
    tooLarge: t('organization.certificateStep.theFileIsTooLarge'),
  });
}

/** The papers of someone a company's legal representative authorized, as the form collects them. */
export interface AuthorizationPapersForm {
  certificate: File;
  /** The authorization letter (giấy uỷ quyền) the representative signed. */
  letter: File;
  /** Both sides of that representative's CCCD. */
  representativeFront: File;
  representativeBack: File;
  /** The representative as on their CCCD, typed by the person. */
  representativeName: string;
  representativeNationalId: string;
}

/**
 * Sends an authorized person's papers as `multipart/form-data`: the certificate, the signed letter
 * and both sides of the representative's CCCD. Core keeps them, sealed, for a System Admin, and
 * the organization waits `IN_REVIEW`. It uses no try.
 */
export async function sendAuthorizationPapers({
  apiBaseUrl,
  token,
  organizationId,
  papers,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  papers: AuthorizationPapersForm;
}): Promise<OrganizationVerification> {
  const form = new FormData();
  form.append('representativeName', papers.representativeName.trim());
  form.append('representativeNationalId', papers.representativeNationalId);
  for (const field of [
    'certificate',
    'letter',
    'representativeFront',
    'representativeBack',
  ] as const)
    form.append(field, papers[field], papers[field].name);
  return postForm({
    apiBaseUrl,
    token,
    organizationId,
    path: 'verification/authorization',
    form,
    tooLarge: t('organization.authorizedPerson.aFileIsTooLarge'),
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
 * A CCCD photo ready to send. Sent as it is when eKYC takes it (`photoNeedsRedraw`): eKYC applies its
 * orientation and scales it down itself. Otherwise (a 48-50 MP phone photo, over the 8 MB and 40 MP
 * limits, or a HEIC) redrawn as a JPEG with its longest side at most `PHOTO_MAX_SIDE`, upright as its
 * own orientation says, with the browser's best smoothing so the card's small print stays sharp.
 */
export async function downscalePhoto(file: File, quality = 0.92): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const original = {
      width: bitmap.width,
      height: bitmap.height,
      bytes: file.size,
      type: file.type,
    };
    if (!photoNeedsRedraw(original)) return file;
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (context) {
      // The default, 'low', aliases a large step down: the lines of code on the back break up.
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, width, height);
    }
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

/** What eKYC found in the CCCD photos checked alone, before the camera check. */
export interface CardCheck {
  /** Whether the photos will do: the card gives no reason of its own for a review. */
  readable: boolean;
  /** The card's reasons (as `REASONS`), then hints why: `blurry`, `glare`, `rotated`. */
  issues: string[];
}

const CARD_HINTS = ['blurry', 'glare', 'rotated'];

/** One issue of a card check, in words the person can act on. */
export const cardIssueText = (issue: string) =>
  CARD_HINTS.includes(issue) ? t(`organization.cardCheck.hints.${issue}`) : reasonText(issue);

/**
 * Has eKYC read the two sides of the CCCD alone, before the camera check, so photos that would send the
 * attempt to review are taken again first. Uses no try and keeps nothing. `path` is the route: the
 * organization's (`.../verification/card-check`) or the person's own (`/v1/console/me/...`, which
 * needs `consentVersion`). Throws when Core refuses or can't be reached.
 */
export async function checkCardPhotos({
  apiBaseUrl,
  token,
  path,
  front,
  back,
  consentVersion,
}: {
  apiBaseUrl: string;
  token: string | null;
  path: string;
  front: Blob;
  back: Blob;
  consentVersion?: string;
}): Promise<CardCheck> {
  const form = new FormData();
  if (consentVersion) form.append('consentVersion', consentVersion);
  form.append('front', front, 'front.jpg');
  form.append('back', back, 'back.jpg');
  const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
  const response = await fetch(`${base}${path}`, {
    method: 'POST',
    cache: 'no-store',
    credentials: consoleCredentials(token).credentials,
    headers: { Accept: 'application/json', ...consoleCredentials(token).headers },
    body: form,
  });
  const body = (await response.json().catch(() => null)) as Partial<CardCheck> | null;
  if (!response.ok || !body) throw new Error(`The card check answered ${response.status}`);
  return {
    readable: body.readable === true,
    issues: Array.isArray(body.issues) ? body.issues.filter((i) => typeof i === 'string') : [],
  };
}

/** The organization's card-check route. */
export const organizationCardCheckPath = (organizationId: string) =>
  `/v1/console/organizations/${encodeURIComponent(organizationId)}/verification/card-check`;
/** The person's own card-check route (founder change). */
export const personCardCheckPath = '/v1/console/me/verification/card-check';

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

import { consoleCredentials } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import type { ConsoleOnboardingVerificationStateResponse } from '@octap/internal-sdk';

export type OrganizationVerification = ConsoleOnboardingVerificationStateResponse;

/** What the person sends for one eKYC attempt. */
export interface VerificationPhotos {
  token: string;
  front: Blob;
  back: Blob;
  /** One photo per action of the challenge, in its order. */
  frames: Blob[];
  /** The legal representative's CCCD, for a company (a household's is on file). */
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
];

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
  const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
  const response = await fetch(
    `${base}/v1/console/organizations/${encodeURIComponent(organizationId)}/verification`,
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
          ? t('organization.verificationPage.aPhotoIsTooLarge')
          : t('organization.verificationPage.theVerificationCouldNotBeSent'),
    );
  }
  return body;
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

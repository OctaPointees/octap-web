import { consoleCredentials } from '@octap/shared/authentication';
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
export const REASON_TEXT: Record<string, string> = {
  challenge_invalid: 'The check was not valid. Start again.',
  challenge_expired: 'The check took longer than 5 minutes. Start again.',
  frames_mismatch: 'A photo is missing for one of the actions.',
  no_face: 'No face was found in one of the photos.',
  multiple_faces: 'More than one face was in a photo. Be alone in front of the camera.',
  action_not_performed: 'One of the actions was not done clearly enough.',
  different_person_in_frames: 'The photos do not all show the same person.',
  spoof_suspected: 'The photos looked like a screen or a printed picture. Use your own face, live.',
  face_mismatch: 'Your face does not match the photo on the CCCD.',
  national_id_mismatch: 'The CCCD number does not match the one registered.',
  face_match_uncertain: 'We could not be sure your face matches the CCCD photo.',
  portrait_not_found: 'The photo on the CCCD could not be found. Take the front again.',
  id_unreadable: 'The CCCD could not be read. Use good light, with no glare.',
  id_read_by_ocr_only: 'Only part of the CCCD could be read.',
  id_sources_disagree: 'The front and the back of the CCCD do not agree.',
  id_expired: 'The CCCD has expired.',
  name_mismatch: 'The name on the CCCD is not the registered representative.',
  name_unreadable: 'The name on the CCCD could not be read.',
};

export const reasonText = (reason: string) => REASON_TEXT[reason] ?? reason.replaceAll('_', ' ');

/** The liveness actions, as the camera screen asks for them. */
export const ACTION_TEXT: Record<string, string> = {
  neutral: 'Look straight at the camera',
  turn_left: 'Turn your head to your left',
  turn_right: 'Turn your head to your right',
  eyes_closed: 'Close your eyes',
  smile: 'Smile',
};

export const actionText = (action: string) => ACTION_TEXT[action] ?? action.replaceAll('_', ' ');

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
          ? 'A photo is too large: use photos of 8 MB or less.'
          : 'The verification could not be sent. Try again.',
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
      (blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be taken'))),
      'image/jpeg',
      quality,
    ),
  );
}

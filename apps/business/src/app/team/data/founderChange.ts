import { askForEmailCode, consoleCredentials } from '@octap/shared/authentication';
import { t } from '@octap/shared/i18n';
import type { FounderChange, PersonVerification } from '../domain/founderChange';

/** Core's answer to a refused request: its `message`, and a `code` for some refusals. */
interface Refusal {
  message?: unknown;
  code?: unknown;
}

/**
 * Sends `form` to Core as `multipart/form-data`, which the SDK client (JSON only) can't send. When
 * Core asks for the code from the sign-in email first (`EMAIL_CODE_REQUIRED`), the app's code dialog
 * asks for it and the form is sent once more. Throws an `Error` with Core's message when it refuses.
 */
async function postForm<T>({
  apiBaseUrl,
  token,
  path,
  form,
  organizationId,
  fallback,
}: {
  apiBaseUrl: string;
  token: string | null;
  path: string;
  form: FormData;
  /** The organization a code from the sign-in email is for, when the route may ask for one. */
  organizationId?: string;
  fallback: string;
}): Promise<T> {
  const base = (apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '');
  const send = () =>
    fetch(`${base}${path}`, {
      method: 'POST',
      cache: 'no-store',
      credentials: consoleCredentials(token).credentials,
      headers: { Accept: 'application/json', ...consoleCredentials(token).headers },
      body: form,
    });
  let response = await send();
  let body = (await response.json().catch(() => null)) as (T & Refusal) | null;
  if (
    response.status === 403 &&
    body?.code === 'EMAIL_CODE_REQUIRED' &&
    organizationId &&
    (await askForEmailCode(organizationId))
  ) {
    response = await send();
    body = (await response.json().catch(() => null)) as (T & Refusal) | null;
  }
  if (!response.ok || !body) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    throw new Error(
      typeof message === 'string' && message
        ? message
        : response.status === 413
          ? t('team.founderChange.aFileIsTooLarge')
          : fallback,
    );
  }
  return body;
}

/**
 * Asks OctaP to make another Owner the founder, with the documents that show the change. Needs the
 * code from the sign-in email.
 */
export function requestFounderChange({
  apiBaseUrl,
  token,
  organizationId,
  targetUserId,
  reason,
  documents,
}: {
  apiBaseUrl: string;
  token: string | null;
  organizationId: string;
  targetUserId: string;
  reason: string;
  documents: File[];
}): Promise<FounderChange> {
  const form = new FormData();
  form.append('targetUserId', targetUserId);
  form.append('reason', reason);
  for (const document of documents) form.append('documents', document, document.name);
  return postForm<FounderChange>({
    apiBaseUrl,
    token,
    organizationId,
    path: `/v1/console/organizations/${encodeURIComponent(organizationId)}/founder-change`,
    form,
    fallback: t('team.founderChange.couldNotSendTheRequest'),
  });
}

/** What the person sends for one attempt of their own eKYC check. */
export interface PersonPhotos {
  token: string;
  nationalId: string;
  fullName: string;
  front: Blob;
  back: Blob;
  /** One photo per action of the challenge, in its order. */
  frames: Blob[];
}

/** Sends one attempt of the person's own eKYC check. */
export function submitPersonVerification({
  apiBaseUrl,
  token,
  photos,
}: {
  apiBaseUrl: string;
  token: string | null;
  photos: PersonPhotos;
}): Promise<PersonVerification> {
  const form = new FormData();
  form.append('token', photos.token);
  form.append('nationalId', photos.nationalId);
  form.append('fullName', photos.fullName);
  form.append('front', photos.front, 'front.jpg');
  form.append('back', photos.back, 'back.jpg');
  photos.frames.forEach((frame, index) => form.append('frames', frame, `frame-${index}.jpg`));
  // The camera frames are taken from the video as it is, not the mirrored preview.
  form.append('mirrored', 'false');
  return postForm<PersonVerification>({
    apiBaseUrl,
    token,
    path: '/v1/console/me/verification/attempts',
    form,
    fallback: t('organization.verificationPage.theVerificationCouldNotBeSent'),
  });
}

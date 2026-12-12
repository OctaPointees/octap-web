import { t } from '../../i18n';
/** What Google reports about a prompt. Under FedCM only some of these methods exist. */
interface PromptMoment {
  getMomentType?(): string;
  isNotDisplayed?(): boolean;
  getNotDisplayedReason?(): string;
  isSkippedMoment?(): boolean;
  getSkippedReason?(): string;
  isDismissedMoment?(): boolean;
  getDismissedReason?(): string;
}

export interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    nonce: string;
    auto_select: boolean;
    use_fedcm_for_prompt?: boolean;
    cancel_on_tap_outside?: boolean;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(
    element: HTMLElement,
    options: { theme: string; size: string; text: string; width: number; locale?: string },
  ): void;
  prompt?(listener?: (moment: PromptMoment) => void): void;
  cancel?(): void;
  disableAutoSelect(): void;
}

const loadedSdk = () =>
  (window as unknown as { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;

let loading: Promise<GoogleIdentity> | undefined;
/** Loads Google Identity Services once per page. */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const existing = loadedSdk();
  if (existing) return Promise.resolve(existing);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error(t('authentication.google.googleSignInCouldNotLoad')));
    };
    const timer = window.setTimeout(fail, 20_000);
    script.onerror = fail;
    script.onload = () => {
      const sdk = loadedSdk();
      if (!sdk) return fail();
      window.clearTimeout(timer);
      resolve(sdk);
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** A fresh nonce binds Google's answer to this one sign-in attempt. */
export const newLoginNonce = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');

/** This is a browser flow-binding check only. Core performs cryptographic verification. */
export function assertLoginNonce(jwt: string, expected: string): void {
  try {
    const part = jwt.split('.')[1];
    const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.nonce === expected) return;
  } catch {
    /* Report the same failure for malformed or mismatching responses. */
  }
  throw new Error(t('authentication.google.googleLoginResponseDidNotMatch'));
}

/** After an explicit sign-out, stops Google from signing the user straight back in. */
export function disableGoogleAutoSelect(): void {
  loadedSdk()?.disableAutoSelect();
}

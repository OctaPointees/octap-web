import type { OctapError } from './lib/errors.js';

/** Client construction options. */
export interface ClientProps {
  /** API origin, for example `https://api.example.com`. */
  apiBaseUrl: string;
  /**
   * Returns the signed-in user's Google ID token, or `null` when signed out. The app's auth owns
   * the token; the SDK reads it fresh for every request and never stores it.
   */
  getAccessToken: () => string | null;
  /**
   * Called when Core answers 401 to a request that carried a token, so the app can sign out.
   * Requests sent without a token don't trigger it.
   */
  onUnauthorized?: () => void;
  /**
   * Called when Core refuses a console change with 403 `EMAIL_CODE_REQUIRED`: the user must enter a
   * code from their own sign-in email first. The app asks for it (sends the code, checks it) and
   * resolves `true` once the window is open, and the client sends the refused request once more;
   * `false` (cancelled) returns the 403 as it came.
   */
  onEmailCodeRequired?: (organizationId: string) => Promise<boolean>;
  /**
   * Called when Core refuses a console request with 403 `VERIFICATION_REQUIRED`: the organization is
   * active but not verified (made before eKYC, or its identity changed), so the console only opens
   * its verification. The 403 still reaches the caller.
   */
  onVerificationRequired?: (organizationId: string) => void;
}

/** Standard result returned by all asynchronous API methods. */
export type OctapResponse<T> = { data: T; error: null } | { data: null; error: OctapError };

export type JsonObject = Record<string, unknown>;

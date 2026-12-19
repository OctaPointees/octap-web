import {
  OctapClient,
  type ConsoleIdentityMeResponse,
  type OctapResponse,
} from '@octap/internal-sdk';

/** What asks the user for a code from their sign-in email, when the app has mounted one. */
let emailCodeHandler: ((organizationId: string) => Promise<boolean>) | null = null;

/**
 * Lets an app answer Core's `EMAIL_CODE_REQUIRED`: `handler` asks the user for the code and resolves
 * `true` once it checked out, and the refused request is sent once more. Returns a function that
 * removes it. Without a handler, the 403 reaches the caller as it came.
 */
export function setEmailCodeHandler(
  handler: (organizationId: string) => Promise<boolean>,
): () => void {
  emailCodeHandler = handler;
  return () => {
    if (emailCodeHandler === handler) emailCodeHandler = null;
  };
}

/** What sends the user to an organization's verification, when the app has set one. */
let verificationHandler: ((organizationId: string) => void) | null = null;

/**
 * Lets an app answer Core's `VERIFICATION_REQUIRED` (an active organization that must be verified
 * before the console uses it), e.g. by opening its verification page. The 403 still reaches the
 * caller. Returns a function that removes it.
 */
export function setVerificationRequiredHandler(
  handler: (organizationId: string) => void,
): () => void {
  verificationHandler = handler;
  return () => {
    if (verificationHandler === handler) verificationHandler = null;
  };
}

/**
 * Asks the user for a code from their sign-in email for `organizationId`, through the app's handler,
 * for a request the SDK client doesn't send (a `multipart/form-data` upload) that Core refused with
 * `EMAIL_CODE_REQUIRED`. Resolves `true` once the code checked out, `false` without a handler.
 */
export function askForEmailCode(organizationId: string): Promise<boolean> {
  return emailCodeHandler ? emailCodeHandler(organizationId) : Promise.resolve(false);
}

/**
 * The `@octap/internal-sdk` client `AuthProvider` hands out as `useAuth().api`. It reads the
 * Google ID token through `getAccessToken` for every request and never stores it. An empty
 * `apiBaseUrl` means the page's own origin (the Vite proxy in development).
 */
export function createCoreClient({
  apiBaseUrl,
  getAccessToken,
  onUnauthorized,
}: {
  apiBaseUrl: string;
  getAccessToken: () => string | null;
  onUnauthorized?: () => void;
}) {
  return new OctapClient({
    apiBaseUrl: apiBaseUrl.trim() || window.location.origin,
    getAccessToken,
    ...(onUnauthorized ? { onUnauthorized } : {}),
    onEmailCodeRequired: (organizationId) =>
      emailCodeHandler ? emailCodeHandler(organizationId) : Promise.resolve(false),
    onVerificationRequired: (organizationId) => verificationHandler?.(organizationId),
  });
}

/**
 * The SDK answers `{ data, error }`. This returns `data`, or throws the `OctapError`, so TanStack
 * Query, mutations and `try`/`catch` see failures the usual way.
 *
 * @example
 * const organization = await unwrap(api.console.organization({ organizationId }));
 */
export async function unwrap<T>(response: Promise<OctapResponse<T>>): Promise<T> {
  const { data, error } = await response;
  if (error) throw error;
  return data;
}

/** The signed-in user and their organizations, from sign-in or `/me`. */
export type ConsoleIdentity = ConsoleIdentityMeResponse;

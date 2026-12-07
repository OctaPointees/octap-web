import { readIdentity } from './identity';
import type { ConsoleIdentity } from './core';

/**
 * Sent with every request the console session cookie authenticates (OCT-432). Core refuses a cookie
 * request without it, so a page on another site can't act with the session.
 */
export const CONSOLE_REQUEST_HEADER = 'X-OctaP-Console';

/**
 * How a request to Core proves who is signed in. With a Google ID token in memory (a `*.pages.dev`
 * preview, where Core's session cookie can't be sent), as a bearer header, cookies left out. Without
 * one, Core's `HttpOnly` session cookie: `credentials: 'include'` sends it to Core's origin, with the
 * console header.
 */
export function consoleCredentials(token: string | null): {
  headers: Record<string, string>;
  credentials: RequestCredentials;
} {
  return token
    ? { headers: { Authorization: `Bearer ${token}` }, credentials: 'same-origin' }
    : { headers: { [CONSOLE_REQUEST_HEADER]: '1' }, credentials: 'include' };
}

const coreUrl = (apiBaseUrl: string, path: string) =>
  `${(apiBaseUrl.trim() || window.location.origin).replace(/\/+$/, '')}${path}`;

/**
 * The user behind Core's console session cookie, or `null` when there is none: never signed in,
 * signed out, ended, or a host the cookie can't reach. Never throws, so a page load without a
 * session simply shows the sign-in form.
 */
export async function readSession(
  apiBaseUrl: string,
  signal?: AbortSignal,
): Promise<ConsoleIdentity | null> {
  try {
    const response = await fetch(coreUrl(apiBaseUrl, '/v1/console/me'), {
      ...consoleCredentials(null),
      cache: 'no-store',
      headers: { Accept: 'application/json', ...consoleCredentials(null).headers },
      signal,
    });
    return response.ok ? readIdentity((await response.json()) as ConsoleIdentity) : null;
  } catch {
    return null;
  }
}

/** Ends Core's console session and clears its cookie. Signing out goes on even if Core can't be reached. */
export async function endSession(apiBaseUrl: string): Promise<void> {
  try {
    await fetch(coreUrl(apiBaseUrl, '/v1/console/auth/sign-out'), {
      ...consoleCredentials(null),
      method: 'POST',
      cache: 'no-store',
      keepalive: true,
    });
  } catch {
    // Offline: the session still ends on its own once idle.
  }
}

/** When a Google ID token expires (its `exp`, in ms), or undefined when it can't be read. */
export function tokenExpiresAt(jwt: string): number | undefined {
  try {
    const payload = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = (JSON.parse(atob(payload)) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

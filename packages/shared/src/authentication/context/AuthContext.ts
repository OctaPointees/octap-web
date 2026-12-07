import { createContext } from 'react';
import type { OctapClient } from '@octap/internal-sdk';
import type { ConsoleIdentity } from '../lib/core';

export type Portal = 'business' | 'admin';

/** Who is signed in, and the ways to change that. Nothing here knows about organizations. */
export interface AuthSession {
  portal: Portal;
  /** Google OAuth client ID. Empty when the portal is not configured for Google sign-in. */
  clientId: string;
  apiBaseUrl: string;
  /**
   * Set while signed in. Core's console session cookie (`HttpOnly`) keeps it across reloads; a Google
   * ID token, where one is still held, stays in memory, never in storage.
   */
  identity?: ConsoleIdentity;
  /** True while a page load asks Core whether a console session is still open. */
  resuming: boolean;
  /** Why the user was signed out without asking, such as an ended session. */
  error: string;
  /** Stores the result of a verified Google sign-in. */
  signIn(identity: ConsoleIdentity, credential: string): void;
  signOut(): void;
  /** Stops waiting for Core's answer on load, so the login form shows instead. */
  cancelResume(): void;
  /** Reads the identity from Core again, for example after an action changed its access. */
  refresh(): Promise<ConsoleIdentity>;
  /**
   * The `@octap/internal-sdk` client. It sends the console session cookie (or the Google ID token
   * where one is held) with every request, and a 401 from Core ends the session. Wrap calls in `unwrap` from `@octap/shared/authentication`
   * to get the data or a thrown `OctapError`.
   */
  api: OctapClient;
  /**
   * The Google ID token where one is still held, else `null` (the session cookie signs requests in).
   * Only for requests the SDK client can't make, such as reading a Server-Sent Events stream with
   * `fetch`: pass it to `consoleCredentials`. Never store it.
   */
  getAccessToken(): string | null;
}

export const AuthContext = createContext<AuthSession | null>(null);

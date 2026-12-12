import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createCoreClient, type ConsoleIdentity } from '../lib/core';
import { createTokenHolder } from '../lib/token';
import { disableGoogleAutoSelect } from '../lib/google';
import { fetchIdentity } from '../lib/identity';
import { endSession, readSession, tokenExpiresAt } from '../lib/session';
import { AuthContext, type AuthSession, type Portal } from './AuthContext';
import { t } from '../../i18n';

export interface AuthProviderProps {
  portal: Portal;
  clientId: string;
  apiBaseUrl?: string;
  /**
   * Runs when the session ends: an explicit sign-out or an expired credential. Clear anything
   * cached for the previous user here, such as the query cache.
   */
  onSessionEnd?: (reason: 'sign-out' | 'expired') => void;
  children: ReactNode;
}

/**
 * Holds the signed-in identity for everything below it (OCT-432).
 *
 * Signing in with Google also starts a console session in Core, kept in an `HttpOnly` cookie no
 * script can read. On load, the provider asks Core for that session first, so a reload or a new tab
 * stays signed in without Google. Where the cookie can't reach Core (a `*.pages.dev` preview is
 * another site), the Google ID token is kept in memory instead, as before, until it expires.
 */
export function AuthProvider({
  portal,
  clientId,
  apiBaseUrl = '',
  onSessionEnd,
  children,
}: AuthProviderProps) {
  // The Google ID token, in memory only and only while the session cookie doesn't work here.
  const [token] = useState(createTokenHolder);
  const [identity, setIdentity] = useState<ConsoleIdentity>();
  const [error, setError] = useState('');
  // Checking Core for a session on load. Without Google sign-in configured there is nothing to check.
  const [resuming, setResuming] = useState(() => !!clientId);
  const check = useRef<AbortController>(undefined);
  const signedIn = useRef(false);
  const sessionEnd = useRef(onSessionEnd);
  useEffect(() => {
    sessionEnd.current = onSessionEnd;
  });

  const show = useCallback((next: ConsoleIdentity | undefined) => {
    signedIn.current = !!next;
    setIdentity(next);
  }, []);

  // Ends the session without asking: it expired, or Core stopped accepting it.
  const expire = useCallback(() => {
    if (!signedIn.current) return;
    token.clear();
    show(undefined);
    setError(t('authentication.authProvider.yourSessionHasEndedSignIn'));
    sessionEnd.current?.('expired');
  }, [token, show]);

  // One client for the whole session. It reads the token for every request, and sends the session
  // cookie when there is none, so it never needs rebuilding when the user signs in or out.
  const api = useMemo(
    () =>
      createCoreClient({
        apiBaseUrl,
        getAccessToken: token.get,
        onUnauthorized: token.unauthorized,
      }),
    [apiBaseUrl, token],
  );
  useEffect(() => token.onUnauthorized(expire), [token, expire]);

  const signIn = useCallback(
    (next: ConsoleIdentity, credential: string) => {
      token.set(credential);
      show(next);
      setError('');
      // Core set the session cookie with that sign-in. Once it's confirmed to reach Core from this
      // page, the Google token isn't needed any more: drop it, so nothing outlives the cookie.
      void readSession(apiBaseUrl).then((session) => {
        if (!session || session.user.id !== next.user.id || token.get() !== credential) return;
        token.clear();
        show(session);
      });
    },
    [apiBaseUrl, token, show],
  );

  const signOut = useCallback(() => {
    void endSession(apiBaseUrl);
    disableGoogleAutoSelect();
    token.clear();
    show(undefined);
    setError('');
    sessionEnd.current?.('sign-out');
  }, [apiBaseUrl, token, show]);

  const refresh = useCallback(async () => {
    const next = await fetchIdentity(api);
    show(next);
    return next;
  }, [api, show]);

  // On load, Core's session (if any) signs the user back in. Not Google: no prompt, no wait.
  useEffect(() => {
    if (!resuming) return;
    const attempt = new AbortController();
    check.current = attempt;
    void readSession(apiBaseUrl, attempt.signal).then((session) => {
      if (attempt.signal.aborted) return;
      if (session) show(session);
      setResuming(false);
    });
    return () => attempt.abort();
  }, [resuming, apiBaseUrl, show]);

  const cancelResume = useCallback(() => {
    check.current?.abort();
    setResuming(false);
  }, []);

  // A Google token ends at its own expiry. A session ends after a quiet spell, which any request
  // renews: when the last known end comes, ask Core whether it is still open.
  useEffect(() => {
    if (!identity) return;
    const credential = token.get();
    const end = (credential && tokenExpiresAt(credential)) || Date.parse(identity.expiresAt);
    const timer = window.setTimeout(
      () => {
        if (token.get()) return expire();
        void readSession(apiBaseUrl).then((session) => (session ? show(session) : expire()));
      },
      Math.max(0, end - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [identity, token, apiBaseUrl, expire, show]);

  const value = useMemo<AuthSession>(
    () => ({
      portal,
      clientId,
      apiBaseUrl,
      identity,
      resuming,
      error,
      signIn,
      signOut,
      cancelResume,
      refresh,
      api,
      getAccessToken: token.get,
    }),
    [
      portal,
      clientId,
      apiBaseUrl,
      identity,
      resuming,
      error,
      signIn,
      signOut,
      cancelResume,
      refresh,
      api,
      token,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

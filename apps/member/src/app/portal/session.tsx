import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { signInWithPopup, type SignInOutcome } from '@/services/portal.service';

interface PortalSession {
  token: string;
  expiresAt: number;
}

/** Why the customer is looking at the sign-in page again. */
export type SignedOutReason = 'expired' | 'no-rewards' | null;

interface SessionValue {
  session: PortalSession | null;
  reason: SignedOutReason;
  signIn: () => Promise<SignInOutcome>;
  signOut: () => void;
  /** Core refused the session: it ended. */
  expire: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

/**
 * The portal session lives in memory only: a reload or "Sign out" drops it, and it ends by itself
 * within the hour Core gives it. Nothing about it is kept in the browser's storage.
 */
export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<PortalSession | null>(null);
  const [reason, setReason] = useState<SignedOutReason>(null);

  const end = useCallback(
    (why: SignedOutReason) => {
      setSession(null);
      setReason(why);
      queryClient.removeQueries({ queryKey: ['portal'] });
    },
    [queryClient],
  );

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => end('expired'), Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session, end]);

  const signIn = useCallback(async () => {
    const outcome = await signInWithPopup();
    if (outcome.kind === 'signed-in') {
      queryClient.removeQueries({ queryKey: ['portal'] });
      setSession({ token: outcome.token, expiresAt: outcome.expiresAt });
      setReason(null);
    } else if (outcome.kind === 'no-rewards') end('no-rewards');
    return outcome;
  }, [queryClient, end]);

  const value = useMemo<SessionValue>(
    () => ({
      session,
      reason,
      signIn,
      signOut: () => end(null),
      expire: () => end('expired'),
    }),
    [session, reason, signIn, end],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePortalSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('usePortalSession needs PortalSessionProvider');
  return value;
}

import { Outlet } from 'react-router';
import { AuthProvider, ResumeGate } from '@octap/shared/authentication';
import { EvidenceProvider } from '@octap/shared/evidence';
import { LanguageBoundary } from '@octap/shared/language';
import { queryClient } from '../queries/client';
import { clearAllChats } from './assistant/data/conversation';
import { suiNetwork } from './status/domain/status';
import { EmailCodeDialog } from '@/components/shared/EmailCodeDialog';
import { VerificationRedirect } from '@/components/shared/VerificationRedirect';

/**
 * What the assistant keeps in this browser, its drafts and each page's chat, goes with the
 * signed-out user. Their chats stay in Core, for them alone.
 */
function clearAssistant() {
  try {
    clearAllChats(window.localStorage);
  } catch {
    /* Storage unavailable: nothing was kept. */
  }
}

/** Sign-in for every route. Organization pages get their organization from the URL. */
export default function BusinessRoot() {
  return (
    <AuthProvider
      portal="business"
      clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''}
      // Locally, Core is reached through the dev server's /v1 proxy, on the app's own origin. A built
      // app is static files with no such proxy (a POST to /v1 there is a 405), so it calls Core at
      // VITE_CORE_API_URL, as the admin app does.
      apiBaseUrl={import.meta.env.DEV ? '' : (import.meta.env.VITE_CORE_API_URL ?? '')}
      onSessionEnd={(reason) => {
        queryClient.clear();
        // An expired sign-in is usually the same person signing in again, who keeps their drafts;
        // those are keyed by user, so another account would not see them anyway.
        if (reason === 'sign-out') clearAssistant();
      }}
    >
      <EvidenceProvider network={suiNetwork()}>
        <ResumeGate>
          <LanguageBoundary>
            <Outlet />
            <EmailCodeDialog />
            <VerificationRedirect />
          </LanguageBoundary>
        </ResumeGate>
      </EvidenceProvider>
    </AuthProvider>
  );
}

import { Outlet } from 'react-router';
import { AuthProvider, ResumeGate } from '@octap/shared/authentication';
import { EvidenceProvider } from '@octap/shared/evidence';
import { LanguageBoundary } from '@octap/shared/language';
import { queryClient } from '../queries/client';
import { clearAllChats } from './assistant/data/conversation';
import { suiNetwork } from './status/domain/status';

/** The assistant's chats and drafts in this browser (OCT-309) go with the signed-out user. */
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
      apiBaseUrl={import.meta.env.VITE_CORE_API_URL ?? ''}
      onSessionEnd={(reason) => {
        queryClient.clear();
        // An expired sign-in is usually the same person signing in again, who keeps their chats;
        // those are keyed by user, so another account would not see them anyway.
        if (reason === 'sign-out') clearAssistant();
      }}
    >
      <EvidenceProvider network={suiNetwork()}>
        <ResumeGate>
          <LanguageBoundary>
            <Outlet />
          </LanguageBoundary>
        </ResumeGate>
      </EvidenceProvider>
    </AuthProvider>
  );
}

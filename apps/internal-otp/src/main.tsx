import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@octap/shared/authentication';
import { ToasterProvider } from '@octap/shared/components';

import './index.css';
import App from './App';
import { initI18n } from '@octap/shared/i18n';
import { LanguageBoundary } from '@octap/shared/language';
import { en, vi } from './locales';

initI18n({ en, vi });

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* System Admins only, as in the admin portal: the same sign-in and the same Core checks. */}
      <AuthProvider
        portal="admin"
        clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''}
        apiBaseUrl={import.meta.env.VITE_CORE_API_URL ?? ''}
        onSessionEnd={() => queryClient.clear()}
      >
        <ToasterProvider>
          <LanguageBoundary>
            <App />
          </LanguageBoundary>
        </ToasterProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);

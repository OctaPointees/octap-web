import { StrictMode } from 'react';
import { BrowserRouter } from 'react-router';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EvidenceProvider, ledgerNetworkOf } from '@octap/shared/evidence';
import { ToasterProvider } from '@octap/shared/components';

import './index.css';
import App from './app';
import { PortalSessionProvider } from './app/portal/session';
import { initI18n } from '@octap/shared/i18n';
import { LanguageBoundary } from '@octap/shared/language';
import { en, vi } from './locales';

initI18n({ en, vi });

const queryClient = new QueryClient({
  // A 404 or a rate limit won't change by asking again at once.
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <EvidenceProvider network={ledgerNetworkOf(import.meta.env.VITE_SUI_NETWORK)}>
          <PortalSessionProvider>
            <ToasterProvider>
              <LanguageBoundary>
                <App />
              </LanguageBoundary>
            </ToasterProvider>
          </PortalSessionProvider>
        </EvidenceProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

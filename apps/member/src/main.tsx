import { StrictMode } from 'react';
import { BrowserRouter } from 'react-router';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EvidenceProvider, ledgerNetworkOf } from '@octap/shared/evidence';

import './index.css';
import App from './app';

const queryClient = new QueryClient({
  // A 404 or a rate limit won't change by asking again at once.
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <EvidenceProvider network={ledgerNetworkOf(import.meta.env.VITE_SUI_NETWORK)}>
          <App />
        </EvidenceProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

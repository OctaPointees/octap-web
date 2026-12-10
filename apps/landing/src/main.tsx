import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

import App from './App';
import { initI18n, LanguageBoundary } from '@octap/shared/i18n';
import { en, vi } from './locales';

initI18n({ en, vi });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageBoundary>
      <App />
    </LanguageBoundary>
  </StrictMode>,
);

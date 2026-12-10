import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './index.css';
import App from './App';
import { initI18n } from '@octap/shared/i18n';
import { LanguageBoundary } from '@octap/shared/language';
import { en, vi } from './locales';

initI18n({ en, vi });

// Public on purpose: no sign-in and no call to Core. Pages are Markdown built into the bundle.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageBoundary>
      <App />
    </LanguageBoundary>
  </StrictMode>,
);

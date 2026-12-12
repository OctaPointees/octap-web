import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '@octap/shared/i18n';
import { en, vi } from './locales';

import './index.css';

import OctaPAppEntryPoint from './app';

initI18n({ en, vi });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OctaPAppEntryPoint />
  </StrictMode>,
);

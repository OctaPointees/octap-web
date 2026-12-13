import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

import App from './App';
import LegalPage from './legal/LegalPage';
import { legalPageFor } from './legal/content';
import { initI18n, onLanguageChange, t } from '@octap/shared/i18n';
import { LanguageBoundary } from '@octap/shared/language';
import { en, vi } from './locales';

initI18n({ en, vi });

/** octap.biz serves this app on every path: /privacy and /terms show a legal page instead. */
const legalPage = legalPageFor(window.location.pathname);

/** The tab title and the search snippet, in the page's language. */
const writeHead = () => {
  document.title = legalPage ? `${t(`legal.${legalPage}.title`)} · OctaP` : t('common.head.title');
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', t('common.head.description'));
};
writeHead();
onLanguageChange(writeHead);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageBoundary>{legalPage ? <LegalPage page={legalPage} /> : <App />}</LanguageBoundary>
  </StrictMode>,
);

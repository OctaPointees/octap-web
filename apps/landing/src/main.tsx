import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

import App from './App';
import LegalPage from './legal/LegalPage';
import PlansPage from './plans/PlansPage';
import { legalPageFor } from './legal/content';
import { initI18n, onLanguageChange, t } from '@octap/shared/i18n';
import { LanguageBoundary } from '@octap/shared/language';
import { en, vi } from './locales';

initI18n({ en, vi });

/** octap.biz serves this app on every path: /privacy and /terms show a legal page, /plans the plans. */
const legalPage = legalPageFor(window.location.pathname);
const plansPage = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/plans';

/** The tab title and the search snippet, in the page's language. */
const writeHead = () => {
  document.title = legalPage
    ? `${t(`legal.${legalPage}.title`)} · OctaP`
    : plansPage
      ? `${t('plans.title')} · OctaP`
      : t('common.head.title');
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', plansPage ? t('plans.lead') : t('common.head.description'));
};
writeHead();
onLanguageChange(writeHead);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageBoundary>
      {legalPage ? <LegalPage page={legalPage} /> : plansPage ? <PlansPage /> : <App />}
    </LanguageBoundary>
  </StrictMode>,
);

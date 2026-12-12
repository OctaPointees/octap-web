// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function PromoStrip() {
  return (
    <section className="w-full grad-brand text-white">
      <div className="flex flex-wrap items-center justify-center md:justify-between gap-4 px-8 py-4 max-w-320 mx-auto">
        <span className="font-head font-bold text-sm md:text-base">
          {t('sections.promoStrip.pointRequestsTarget')}{' '}
          <span className="text-amber">{t('sections.promoStrip.under2s')}</span>{' '}
          {t('sections.promoStrip.balanceQueriesTarget')}{' '}
          <span className="text-amber">{t('sections.promoStrip.under500ms')}</span>
        </span>
        <a
          href="#features"
          className="btn-pill px-5 py-2 text-xs font-bold"
          style={{ background: '#fff', color: 'var(--purple)' }}
        >
          {t('sections.promoStrip.learnMore')}
        </a>
      </div>
    </section>
  );
}

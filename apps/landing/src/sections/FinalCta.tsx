// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { BUSINESS_URL } from '../config';
import { t } from '@octap/shared/i18n';

export default function FinalCta() {
  return (
    <section className="py-16">
      <div className="max-w-250 mx-auto px-8 text-center rounded-box py-16 px-10 relative overflow-hidden grad-brand text-white shadow-float">
        <h2 className="relative font-head text-3xl font-extrabold mb-4">
          {t('sections.finalCta.startBuildingYourOwnLoyaltyProgram')}
        </h2>
        <p className="relative text-white/85 max-w-lg mx-auto mb-8">
          {t('sections.finalCta.runPointsAndVouchersForYour')}
        </p>
        <a
          href={BUSINESS_URL}
          className="relative btn-pill text-sm font-bold px-7 py-3.5"
          style={{ background: '#fff', color: 'var(--purple)' }}
        >
          {t('sections.finalCta.getStarted')}
        </a>
      </div>
    </section>
  );
}

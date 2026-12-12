// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function StatsBand() {
  return (
    <section className="py-6">
      <div className="mx-4 md:mx-8 rounded-box grad-brand text-white py-16 px-8">
        <h3 className="font-head text-center text-2xl md:text-3xl font-extrabold mb-10">
          {t('sections.statsBand.illustrativeMilestones')}{' '}
          <span className="text-amber">{t('sections.statsBand.demoData')}</span>
        </h3>
        <div className="max-w-225 mx-auto grid grid-cols-3 gap-6 text-center">
          <div>
            <div className="text-amber font-head text-4xl md:text-5xl font-extrabold">128,400+</div>
            <div className="text-xs md:text-sm text-white/80 mt-2">
              {t('sections.statsBand.pointsIssuedDemo')}
            </div>
          </div>
          <div>
            <div className="font-head text-4xl md:text-5xl font-extrabold text-white">340+</div>
            <div className="text-xs md:text-sm text-white/80 mt-2">
              {t('sections.statsBand.merchantsOnboardedDemo')}
            </div>
          </div>
          <div>
            <div className="text-amber font-head text-4xl md:text-5xl font-extrabold">99.9%</div>
            <div className="text-xs md:text-sm text-white/80 mt-2">
              {t('sections.statsBand.ledgerUptimeTarget')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

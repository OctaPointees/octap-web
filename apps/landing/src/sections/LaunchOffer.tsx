// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function LaunchOffer() {
  return (
    <section className="max-w-320 mx-auto px-8 py-10">
      <div className="rounded-box grad-brand text-white p-12 md:p-16 flex flex-col md:flex-row items-center justify-between gap-8 shadow-float relative overflow-hidden">
        <div className="relative max-w-xl">
          <span
            className="inline-block px-3 py-1 rounded-full text-xs font-bold mb-4"
            style={{ background: 'rgba(255,255,255,0.18)' }}
          >
            {t('sections.launchOffer.launchOffer')}
          </span>
          <h3 className="font-head text-3xl font-extrabold mb-3">
            {t('sections.launchOffer.pointsYourCustomersActuallyWantTo')}
          </h3>
          <p className="text-white/85 leading-relaxed">
            {t('sections.launchOffer.launchAPilotLoyaltyProgramOn')}
          </p>
        </div>
        <a
          href="#lead-gen"
          className="relative btn-pill text-sm px-7 py-3.5 flex-shrink-0"
          style={{ background: '#fff', color: 'var(--purple)' }}
        >
          {t('sections.launchOffer.seeTheOffer')}
        </a>
      </div>
    </section>
  );
}

// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function GoodToKnow() {
  return (
    <section className="py-20">
      <div
        className="rounded-box mx-4 md:mx-8 p-12 md:p-16"
        style={{ background: 'linear-gradient(160deg,var(--tint),#fff 60%)' }}
      >
        <div className="max-w-295 mx-auto">
          <h2 className="font-head text-4xl font-extrabold tracking-tight text-center mb-12">
            {t('sections.goodToKnow.goodToKnow')}
          </h2>
          <div className="grid md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="mx-auto size-16 rounded-full grad-brand text-white flex items-center justify-center mb-4 shadow-float-sm">
                <i className="ri-git-branch-line text-xl"></i>
              </div>
              <span className="pill-chip inline-block px-4 py-1.5 text-xs mb-3">
                {t('sections.goodToKnow.merchantIsolated')}
              </span>
              <p className="text-sm text-muted leading-relaxed">
                {t('sections.goodToKnow.pointsStayInsideOneMerchantTheres')}
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto size-16 rounded-full grad-brand text-white flex items-center justify-center mb-4 shadow-float-sm">
                <i className="ri-exchange-dollar-line text-xl"></i>
              </div>
              <span className="pill-chip inline-block px-4 py-1.5 text-xs mb-3">
                {t('sections.goodToKnow.notCash')}
              </span>
              <p className="text-sm text-muted leading-relaxed">
                {t('sections.goodToKnow.pointsArePromotionalCreditNotMoney')}
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto size-16 rounded-full grad-brand text-white flex items-center justify-center mb-4 shadow-float-sm">
                <i className="ri-apps-2-line text-xl"></i>
              </div>
              <span className="pill-chip inline-block px-4 py-1.5 text-xs mb-3">
                {t('sections.goodToKnow.referenceApps')}
              </span>
              <p className="text-sm text-muted leading-relaxed">
                {t('sections.goodToKnow.theEndUserAppsShownHere')}
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto size-16 rounded-full grad-brand text-white flex items-center justify-center mb-4 shadow-float-sm">
                <i className="ri-gas-station-line text-xl"></i>
              </div>
              <span className="pill-chip inline-block px-4 py-1.5 text-xs mb-3">
                {t('sections.goodToKnow.gasSponsored')}
              </span>
              <p className="text-sm text-muted leading-relaxed">
                {t('sections.goodToKnow.confirmingATransactionOnTheBlockchain')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

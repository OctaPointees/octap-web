// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight text-center">
          {t('sections.howItWorks.howItWorks')}
        </h2>
        <p className="mt-3 text-center text-muted max-w-xl mx-auto">
          {t('sections.howItWorks.fiveStepsCarryEveryTransactionFrom')}
        </p>
      </div>
      <div className="mt-12 overflow-x-auto">
        <div className="flex gap-6 px-8 w-max mx-auto">
          <div className="step-card shadow-float-sm w-57.5 p-6 flex-shrink-0">
            <div className="relative mb-5">
              <div className="bg-purple absolute -inset-2.5 rounded-full opacity-[0.14]"></div>
              <div className="relative size-16 rounded-full grad-brand text-white flex items-center justify-center shadow-float-sm">
                <i className="ri-bank-card-fill text-3xl"></i>
              </div>
            </div>
            <div className="text-xs font-mono font-bold text-pink mb-1">
              {t('sections.howItWorks.s01Pay')}
            </div>
            <h4 className="font-head font-bold mb-2">{t('sections.howItWorks.customerPays')}</h4>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.howItWorks.shopperChecksOutAtAPartners')}
            </p>
          </div>
          <div className="step-card shadow-float-sm w-57.5 p-6 flex-shrink-0">
            <div className="relative mb-5">
              <div className="bg-purple absolute -inset-2.5 rounded-full opacity-[0.14]"></div>
              <div className="relative size-16 rounded-full grad-brand text-white flex items-center justify-center shadow-float-sm">
                <i className="ri-fingerprint-fill text-3xl"></i>
              </div>
            </div>
            <div className="text-xs font-mono font-bold text-pink mb-1">
              {t('sections.howItWorks.s02SignIn')}
            </div>
            <h4 className="font-head font-bold mb-2">{t('sections.howItWorks.signsIn')}</h4>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.howItWorks.enokiZkloginVerifiesIdentityWithA')}
            </p>
          </div>
          <div className="step-card shadow-float-sm w-57.5 p-6 flex-shrink-0">
            <div className="relative mb-5">
              <div className="bg-purple absolute -inset-2.5 rounded-full opacity-[0.14]"></div>
              <div className="relative size-16 rounded-full grad-brand text-white flex items-center justify-center shadow-float-sm">
                <i className="ri-settings-3-fill text-3xl"></i>
              </div>
            </div>
            <div className="text-xs font-mono font-bold text-pink mb-1">
              {t('sections.howItWorks.s03Gateway')}
            </div>
            <h4 className="font-head font-bold mb-2">
              {t('sections.howItWorks.gatewayAppliesRules')}
            </h4>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.howItWorks.octapsGatewayChecksTheMerchantsActive')}
            </p>
          </div>
          <div className="step-card shadow-float-sm w-57.5 p-6 flex-shrink-0">
            <div className="relative mb-5">
              <div className="bg-purple absolute -inset-2.5 rounded-full opacity-[0.14]"></div>
              <div className="relative size-16 rounded-full grad-brand text-white flex items-center justify-center shadow-float-sm">
                <i className="ri-box-3-fill text-3xl"></i>
              </div>
            </div>
            <div className="text-xs font-mono font-bold text-pink mb-1">
              {t('sections.howItWorks.s04SuiLedger')}
            </div>
            <h4 className="font-head font-bold mb-2">{t('sections.howItWorks.recordedOnSui')}</h4>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.howItWorks.writtenToTheMerchantsIsolatedMove')}
            </p>
          </div>
          <div className="step-card shadow-float-sm w-57.5 p-6 flex-shrink-0">
            <div className="relative mb-5">
              <div className="bg-purple absolute -inset-2.5 rounded-full opacity-[0.14]"></div>
              <div className="relative size-16 rounded-full grad-brand text-white flex items-center justify-center shadow-float-sm">
                <i className="ri-award-fill text-3xl"></i>
              </div>
            </div>
            <div className="text-xs font-mono font-bold text-pink mb-1">
              {t('sections.howItWorks.s05Proof')}
            </div>
            <h4 className="font-head font-bold mb-2">{t('sections.howItWorks.verifiableProof')}</h4>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.howItWorks.customerAndMerchantCanBothCheck')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

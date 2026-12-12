// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 py-20">
      <div className="max-w-205 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight mb-10">
          {t('sections.faq.frequentlyAskedQuestions')}
        </h2>
        <div className="space-y-3">
          <details className="group card-tint rounded-field px-6 py-4" open>
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.whatExactlyIsOctap')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.aCreditAsAServicePlatform')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.doShoppersNeedACryptoWallet')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.noCustomersSignInWithGoogle')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.canPointsBeCashedOutTo')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.noPointsArePromotionalCreditNever')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.canPointsMoveBetweenDifferentShops')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.onlyWithinTheSameMerchantsShops')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.howIsFraudPrevented')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.everyPointIssuedOrRedeemedIs')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.howDoDevelopersIntegrate')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.throughTheTypescriptSdkScopedApi')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.whatIsMcp')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.theModelContextProtocolLetsAi')}
            </p>
          </details>
          <details className="group card-tint rounded-field px-6 py-4">
            <summary className="flex items-center justify-between cursor-pointer font-bold text-sm list-none">
              {t('sections.faq.isThisAProductionSystem')}
              <i className="ri-arrow-down-s-line chev transition-transform"></i>
            </summary>
            <p className="mt-3 text-sm text-muted leading-relaxed">
              {t('sections.faq.thisIsACapstoneProjectThe')}
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}

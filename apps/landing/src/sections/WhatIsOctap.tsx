// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function WhatIsOctap() {
  return (
    <section className="max-w-320 mx-auto px-8 py-24">
      <div className="grid md:grid-cols-3 gap-6">
        <div className="card-tint rounded-field p-8">
          <div className="size-12 rounded-md grad-brand flex items-center justify-center text-white mb-5">
            <i className="ri-store-2-line text-xl"></i>
          </div>
          <h3 className="font-head text-lg font-bold mb-2">
            {t('sections.whatIsOctap.isolatedPerMerchant')}
          </h3>
          <p className="text-sm text-muted leading-relaxed">
            {t('sections.whatIsOctap.everyBusinessRunsItsOwnPoints')}
          </p>
        </div>
        <div className="card-tint rounded-field p-8">
          <div className="size-12 rounded-md grad-brand flex items-center justify-center text-white mb-5">
            <i className="ri-shield-check-line text-xl"></i>
          </div>
          <h3 className="font-head text-lg font-bold mb-2">
            {t('sections.whatIsOctap.verifiableOnSui')}
          </h3>
          <p className="text-sm text-muted leading-relaxed">
            {t('sections.whatIsOctap.eachPointEarnedOrRedeemedIs')}
          </p>
        </div>
        <div className="card-tint rounded-field p-8">
          <div className="size-12 rounded-md grad-brand flex items-center justify-center text-white mb-5">
            <i className="ri-wallet-3-line text-xl"></i>
          </div>
          <h3 className="font-head text-lg font-bold mb-2">
            {t('sections.whatIsOctap.noWalletNeeded')}
          </h3>
          <p className="text-sm text-muted leading-relaxed">
            {t('sections.whatIsOctap.customersSignInWithGoogleEmail')}
          </p>
        </div>
      </div>
    </section>
  );
}

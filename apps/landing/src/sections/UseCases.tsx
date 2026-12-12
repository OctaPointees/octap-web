// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function UseCases() {
  return (
    <section id="who" className="scroll-mt-20 py-20">
      <div className="max-w-225 mx-auto px-8 text-center">
        <h2 className="font-head text-4xl font-extrabold tracking-tight">
          {t('sections.useCases.aPointsPlatformBuiltFor')}{' '}
          <span className="grad-text">{t('sections.useCases.everyone')}</span>{' '}
          {t('sections.useCases.involved')}
        </h2>
        <p className="mt-4 text-muted leading-relaxed">
          {t('sections.useCases.octapServesThreeGroupsOfPeople')}
        </p>
      </div>
      <div className="max-w-295 mx-auto px-8 mt-12 grid md:grid-cols-3 gap-6">
        <div className="card-tint rounded-field p-8">
          <i className="ri-store-2-line text-3xl text-purple"></i>
          <h3 className="font-head text-xl font-bold mt-4 mb-4">
            {t('sections.useCases.merchantsBusinessPartners')}
          </h3>
          <ul className="space-y-2.5 text-sm text-muted">
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.setUpYourOrganizationProfileAnd')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.launchAndManageCampaignsVouchersAnd')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.getSalesReportsAndNotificationsManage')}
            </li>
          </ul>
        </div>
        <div className="card-tint rounded-field p-8">
          <i className="ri-code-s-slash-line text-3xl text-purple"></i>
          <h3 className="font-head text-xl font-bold mt-4 mb-4">
            {t('sections.useCases.developersIntegrators')}
          </h3>
          <ul className="space-y-2.5 text-sm text-muted">
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.typescriptSdkAndScopedApiKeys')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.webhooksAndRealTimeApiSdk')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.isolatedSandboxWithMockTransactions')}
            </li>
          </ul>
        </div>
        <div className="card-tint rounded-field p-8">
          <i className="ri-smartphone-line text-3xl text-purple"></i>
          <h3 className="font-head text-xl font-bold mt-4 mb-4">
            {t('sections.useCases.endUsers')}
          </h3>
          <ul className="space-y-2.5 text-sm text-muted">
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.earnAndRedeemByScanningA')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.balanceHistoryAndExpiryWarningsIn')}
            </li>
            <li className="flex gap-2">
              <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
              {t('sections.useCases.verifyAPointOrVoucherAgainst')}
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

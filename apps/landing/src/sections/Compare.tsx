// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Compare() {
  return (
    <section id="compare" className="scroll-mt-20 py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight mb-10">
          {t('sections.compare.howOctapCompares')}
        </h2>
        <div className="overflow-x-auto rounded-field shadow-float-sm border border-purple/10">
          <table className="w-full text-sm border-collapse min-w-220">
            <thead>
              <tr className="bg-tint text-left">
                <th className="p-4 font-bold text-muted w-[18%]"></th>
                <th className="p-4 font-bold text-pink w-[20%]">OctaP</th>
                <th className="p-4 font-bold text-muted w-[20%]">
                  {t('sections.compare.centralizedDb')}
                </th>
                <th className="p-4 font-bold text-muted w-[20%]">{t('sections.compare.urbox')}</th>
                <th className="p-4 font-bold text-muted w-[20%]">
                  {t('sections.compare.talonOne')}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="ledger-row">
                <td className="p-4 font-bold">{t('sections.compare.auditability')}</td>
                <td className="p-4 font-medium">
                  {t('sections.compare.pointHistoryIsRecordedOnSui')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.accuracyDependsOnTrustingTheOperator')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.closedMarketplaceLedgerNotExposedFor')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.proprietaryAuditTrailInsideTheVendors')}
                </td>
              </tr>
              <tr className="ledger-row">
                <td className="p-4 font-bold">{t('sections.compare.tenantIsolation')}</td>
                <td className="p-4 font-medium">
                  {t('sections.compare.eachMerchantsPointsAreASeparate')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.dependsOnCustomSchemaDesignPer')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.sharedMarketplaceModelNotBuiltAround')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.configurablePerAccountWithinOneShared')}
                </td>
              </tr>
              <tr className="ledger-row">
                <td className="p-4 font-bold">{t('sections.compare.whiteLabelSdk')}</td>
                <td className="p-4 font-medium">
                  {t('sections.compare.typescriptSdkAndApiKeysTo')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.usuallyBuiltInHouseNoPackaged')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.consumerFacingMarketplaceNotABackend')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.hasAnApiAimedAtEnterprise')}
                </td>
              </tr>
              <tr className="ledger-row">
                <td className="p-4 font-bold">{t('sections.compare.onboardingFriction')}</td>
                <td className="p-4 font-medium">{t('sections.compare.signInWithGoogleEmailOr')}</td>
                <td className="p-4 text-muted">
                  {t('sections.compare.typicallyAccountPasswordAnotherLoginTo')}
                </td>
                <td className="p-4 text-muted">{t('sections.compare.signUpInsideTheUrboxApp')}</td>
                <td className="p-4 text-muted">
                  {t('sections.compare.dependsEntirelyOnWhatTheMerchant')}
                </td>
              </tr>
              <tr className="ledger-row">
                <td className="p-4 font-bold">{t('sections.compare.aiMcpReadiness')}</td>
                <td className="p-4 font-medium">
                  {t('sections.compare.builtInMcpServerForAgents')}
                </td>
                <td className="p-4 text-muted">
                  {t('sections.compare.needsCustomIntegrationWork')}
                </td>
                <td className="p-4 text-muted">{t('sections.compare.noAgentProtocolExposed')}</td>
                <td className="p-4 text-muted">
                  {t('sections.compare.restWebhooksOnlyNoAgentContext')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

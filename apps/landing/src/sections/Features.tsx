// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight mb-10">
          {t('sections.features.features')}
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="rounded-field p-7 bg-white border border-purple/10">
            <span className="text-xs font-mono font-bold text-pink uppercase tracking-wide">
              FE-01
            </span>
            <div className="bg-purple size-14 rounded-full flex items-center justify-center mb-4 text-white">
              <i className="ri-coins-fill text-3xl"></i>
            </div>
            <h3 className="font-head text-base font-bold mb-1.5">
              {t('sections.features.rewardPointsVouchers')}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.features.earnAndRedeemAcrossAMerchants')}
            </p>
          </div>
          <div className="rounded-field p-7 bg-white border border-purple/10">
            <span className="text-xs font-mono font-bold text-purple uppercase tracking-wide">
              FE-02
            </span>
            <div className="bg-purple size-14 rounded-full flex items-center justify-center mb-4 text-white">
              <i className="ri-dashboard-3-fill text-3xl"></i>
            </div>
            <h3 className="font-head text-base font-bold mb-1.5">
              {t('sections.features.modularPartnerDashboard')}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.features.organizationProfileAndSubdomainMembersAn')}
            </p>
          </div>
          <div className="rounded-field p-7 bg-white border border-purple/10">
            <span className="text-xs font-mono font-bold text-purple uppercase tracking-wide">
              FE-03
            </span>
            <div className="bg-purple size-14 rounded-full flex items-center justify-center mb-4 text-white">
              <i className="ri-admin-fill text-3xl"></i>
            </div>
            <h3 className="font-head text-base font-bold mb-1.5">
              {t('sections.features.systemAdminDashboard')}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.features.approvePartnersProvisionAccountsAndSubdo')}
            </p>
          </div>
          <div className="rounded-field p-7 bg-white border border-purple/10">
            <span className="text-xs font-mono font-bold text-pink uppercase tracking-wide">
              FE-04
            </span>
            <div className="bg-purple size-14 rounded-full flex items-center justify-center mb-4 text-white">
              <i className="ri-cpu-fill text-3xl"></i>
            </div>
            <h3 className="font-head text-base font-bold mb-1.5">
              {t('sections.features.aiReadyMcpServer')}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.features.aiAgentsAndChatbotsQueryBalances')}
            </p>
          </div>
          <div className="rounded-field p-7 bg-white border border-purple/10">
            <span className="text-xs font-mono font-bold text-pink uppercase tracking-wide">
              FE-05
            </span>
            <div className="bg-purple size-14 rounded-full flex items-center justify-center mb-4 text-white">
              <i className="ri-terminal-box-fill text-3xl"></i>
            </div>
            <h3 className="font-head text-base font-bold mb-1.5">
              {t('sections.features.developerSdkSuite')}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              {t('sections.features.typescriptSdkScopedApiKeysAnd')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

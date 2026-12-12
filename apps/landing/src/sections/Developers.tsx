// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Developers() {
  return (
    <section id="developers" className="scroll-mt-20 py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight mb-10">
          {t('sections.developers.builtForDevelopers')}
        </h2>
        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <div className="lg:col-span-3 rounded-field p-6 overflow-x-auto bg-[#1d1330] shadow-float-sm">
            <div className="text-xs font-mono text-bloom mb-3 uppercase tracking-wide">
              {t('sections.developers.illustrativeNotALiveEndpoint')}
            </div>
            <pre className="font-mono text-sm leading-relaxed text-[#e7defb]">
              <code>{String.raw`import { OctaPClient } from '@octap/sdk';

const octap = new OctaPClient({
apiKey: process.env.OCTAP_API_KEY,
});

const result = await octap.points.earn({
merchantId: 'lotus-mart',
customerRef: 'phone:+84901234567',
code: 'RCPT-48213',
});

console.log(result.pointsIssued, result.ledgerRecordId);`}</code>
            </pre>
          </div>
          <div className="lg:col-span-2 card-tint rounded-field p-7">
            <h3 className="font-head text-sm font-bold mb-4 flex items-center gap-2">
              <i className="ri-cpu-line text-purple"></i>
              {t('sections.developers.aiReadyMcpServer')}
            </h3>
            <ul className="space-y-3 text-sm text-muted">
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.developers.agentsCanQueryPointBalancesAnd')}
              </li>
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.developers.campaignChangesStayInsideEachPartners')}
              </li>
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.developers.anyMutationAnAgentProposesNeeds')}
              </li>
            </ul>
            <p className="mt-5 text-xs font-mono text-muted">
              {t('sections.developers.apiSdkBalanceQueriesTargetUnder')}
            </p>
          </div>
        </div>

        {/* Relocated from hero: the architecture diagram fits the technical section better than the top-of-page hero photo. */}
        <div className="mt-10">
          <span className="text-xs font-mono font-bold text-pink uppercase tracking-wide">
            {t('sections.developers.platformArchitectureAtAGlance')}
          </span>
          <div
            className="relative rounded-box border border-purple/12 p-6 md:p-7 mt-3"
            style={{ background: '#ffffff' }}
          >
            <div className="grid md:grid-cols-[1fr_1.3fr_1fr] gap-2.5 items-stretch">
              {/* Channels */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-mono font-bold tracking-wider text-muted">
                  {t('sections.developers.channels')}
                </span>
                <div className="bg-tint rounded-md p-3 flex-1">
                  <i className="ri-store-2-line text-purple text-sm"></i>
                  <div className="text-xs font-bold mt-1.5 leading-tight">
                    {t('sections.developers.posWebApps')}
                  </div>
                  <div className="text-xs text-muted mt-1 leading-snug">
                    {t('sections.developers.earnRedeemViaTheTypescriptSdk')}
                  </div>
                </div>
                <div className="bg-tint rounded-md p-3 flex-1">
                  <i className="ri-robot-2-line text-purple text-sm"></i>
                  <div className="text-xs font-bold mt-1.5 leading-tight">
                    {t('sections.developers.aiAgentsMcp')}
                  </div>
                  <div className="text-xs text-muted mt-1 leading-snug">
                    {t('sections.developers.queryBalancesWithinRbac')}
                  </div>
                </div>
              </div>
              {/* OctaP Platform */}
              <div className="bg-purple rounded-md p-3.5 flex flex-col text-white">
                <span className="text-xs font-mono font-bold tracking-wider text-white/70">
                  {t('sections.developers.octapPlatform')}
                </span>
                <div className="text-sm font-extrabold mt-1.5 font-head">
                  {t('sections.developers.creditEngine')}
                </div>
                <div className="text-xs text-white/70 mb-2.5">
                  {t('sections.developers.tenantIsolatedPointsVouchers')}
                </div>
                <div className="space-y-1.5">
                  <div
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    style={{ background: 'rgba(255,255,255,0.16)' }}
                  >
                    {t('sections.developers.earnRedeemExpire')}
                  </div>
                  <div
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    style={{ background: 'rgba(255,255,255,0.16)' }}
                  >
                    {t('sections.developers.partnerDashboard')}
                  </div>
                  <div
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    style={{ background: 'rgba(255,255,255,0.16)' }}
                  >
                    {t('sections.developers.mcpAdapter')}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mt-2.5">
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-sm text-white"
                    style={{ background: 'rgba(255,255,255,0.22)' }}
                  >
                    {t('sections.developers.lotusMart')}
                  </span>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-sm text-white"
                    style={{ background: 'rgba(255,255,255,0.22)' }}
                  >
                    {t('sections.developers.phCPh')}
                  </span>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-sm text-white"
                    style={{ background: 'rgba(255,255,255,0.22)' }}
                  >
                    {t('sections.developers.sIGNBooks')}
                  </span>
                </div>
              </div>
              {/* Sui Ledger */}
              <div className="bg-tint rounded-md p-3 flex flex-col gap-1.5">
                <span className="text-xs font-mono font-bold tracking-wider text-muted">
                  {t('sections.developers.suiLedger')}
                </span>
                <div className="rounded-lg px-2 py-1.5" style={{ background: '#ffffff' }}>
                  <div className="text-xs font-bold">{t('sections.developers.issueCredit')}</div>
                  <div className="text-xs font-mono text-muted">
                    {t('sections.developers.s0x9f3aC21eFinal')}
                  </div>
                </div>
                <div className="rounded-lg px-2 py-1.5" style={{ background: '#ffffff' }}>
                  <div className="text-xs font-bold">{t('sections.developers.redeemVoucher')}</div>
                  <div className="text-xs font-mono text-muted">
                    {t('sections.developers.s0x4b7dA08fFinal')}
                  </div>
                </div>
                <div className="mt-0.5 space-y-1">
                  <div className="flex items-center gap-1 text-xs text-muted">
                    <i className="ri-checkbox-circle-fill text-xs text-pink"></i>
                    {t('sections.developers.immutableAuditTrail')}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted">
                    <i className="ri-checkbox-circle-fill text-xs text-pink"></i>
                    {t('sections.developers.walletlessZklogin')}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-center gap-1.5 mt-3 text-xs font-mono text-muted">
              <i className="ri-arrow-right-line"></i>
              {t('sections.developers.write')}
              <span className="mx-1">·</span>
              <i className="ri-arrow-left-line"></i>
              {t('sections.developers.verify')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

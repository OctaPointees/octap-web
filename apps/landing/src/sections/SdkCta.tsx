// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function SdkCta() {
  return (
    <section className="py-14">
      <div className="max-w-250 mx-auto px-8 rounded-box border border-purple/15 flex flex-col md:flex-row items-center justify-between gap-6 p-10">
        <div>
          <h3 className="font-head text-xl font-bold mb-1">
            {t('sections.sdkCta.readyToWireThisIntoYour')}
          </h3>
          <p className="text-sm text-muted">{t('sections.sdkCta.typescriptSdkSandboxAndAnMcp')}</p>
        </div>
        <a
          href="#developers"
          className="btn-pill btn-outline text-sm px-6 py-3 inline-flex items-center gap-1.5 flex-shrink-0"
        >
          {t('sections.sdkCta.exploreTheDeveloperSdk')} <i className="ri-arrow-right-line"></i>
        </a>
      </div>
    </section>
  );
}

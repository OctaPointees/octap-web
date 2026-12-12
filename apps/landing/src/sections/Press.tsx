// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Press() {
  return (
    <section className="py-14">
      <div className="max-w-320 mx-auto px-8 text-center mb-8">
        <h3 className="font-head text-xl font-bold text-muted">
          {t('sections.press.whatThePressIsSaying')}{' '}
          <span className="text-xs font-normal">
            {t('sections.press.fictionalForIllustration')}
          </span>
        </h3>
      </div>
      <div className="max-w-275 mx-auto px-8">
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
          <div className="flex items-center gap-2 whitespace-nowrap text-muted font-head font-bold">
            <i className="ri-newspaper-line text-purple"></i>
            {t('sections.press.viettechWeeklyARefreshinglyHonestApproac')}
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap text-muted font-head font-bold">
            <i className="ri-newspaper-line text-purple"></i>
            {t('sections.press.saasReviewVnTheMcpServer')}
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap text-muted font-head font-bold">
            <i className="ri-newspaper-line text-purple"></i>
            {t('sections.press.retailAsiaDigestMerchantIsolatedLedgers')}
          </div>
        </div>
      </div>
    </section>
  );
}

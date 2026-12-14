// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { BUSINESS_URL } from '../config';
import { t } from '@octap/shared/i18n';

export default function FinalCta() {
  return (
    <section className="pb-24">
      <div className="max-w-320 mx-auto px-8">
        <div className="flex flex-col items-start gap-6 rounded-box border border-line bg-surface px-10 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-head text-3xl font-extrabold tracking-tight">
              {t('sections.finalCta.title')}
            </h2>
            <p className="mt-2 text-muted">{t('sections.finalCta.body')}</p>
          </div>
          <a href={BUSINESS_URL} className="btn-pill btn-primary shrink-0 px-7 py-3.5 text-sm">
            {t('sections.finalCta.getStarted')}
          </a>
        </div>
      </div>
    </section>
  );
}

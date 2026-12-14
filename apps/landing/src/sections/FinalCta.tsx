// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import { LiquidField } from './motion';

export default function FinalCta() {
  return (
    <section className="hero-dark relative isolate overflow-hidden text-white">
      <LiquidField className="absolute inset-0 -z-10 size-full" />
      <div className="hero-grain -z-10" aria-hidden="true" />
      <div data-reveal className="mx-auto max-w-[76rem] px-6 py-32 text-center lg:px-8">
        <h2 className="display mx-auto max-w-3xl text-5xl sm:text-6xl">
          {t('sections.finalCta.title')}
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">{t('sections.finalCta.body')}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a href={BUSINESS_URL} className="btn btn-light">
            {t('sections.finalCta.getStarted')}
            <i className="ri-arrow-right-line" aria-hidden="true" />
          </a>
          <a href={DOCS_URL} className="btn btn-glass">
            {t('sections.finalCta.readTheDocs')}
          </a>
        </div>
      </div>
    </section>
  );
}

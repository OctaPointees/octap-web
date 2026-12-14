// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';

const QUESTIONS = ['what', 'wallet', 'cash', 'shared', 'verified', 'integrate', 'ai'] as const;

export default function Faq() {
  return (
    <section id="faq" className="py-24">
      <div className="max-w-205 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight">
          {t('sections.faq.title')}
        </h2>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {QUESTIONS.map((id, index) => (
            <details key={id} className="group py-5" open={index === 0}>
              <summary className="flex list-none items-center justify-between gap-4 font-head text-base font-bold">
                {t(`sections.faq.${id}.q`)}
                <i
                  className="ri-arrow-down-s-line chev text-xl text-muted transition-transform"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                {t(`sections.faq.${id}.a`)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';

const STEPS = ['signUp', 'verify', 'program', 'connect', 'members'] as const;

export default function HowItWorks() {
  return (
    <section id="how" className="bg-surface py-24">
      <div className="max-w-320 mx-auto px-8">
        <div className="max-w-2xl">
          <h2 className="font-head text-4xl font-extrabold tracking-tight">
            {t('sections.howItWorks.title')}
          </h2>
          <p className="mt-4 text-lg text-muted">{t('sections.howItWorks.lead')}</p>
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-5">
          {STEPS.map((id, index) => (
            <li key={id} className="relative">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-purple font-head text-sm font-bold text-white">
                  {index + 1}
                </span>
                {index < STEPS.length - 1 && (
                  <span className="hidden h-px flex-1 bg-line md:block" aria-hidden="true" />
                )}
              </div>
              <h3 className="mt-4 font-head text-base font-bold">
                {t(`sections.howItWorks.${id}.title`)}
              </h3>
              <p className="mt-1.5 pr-4 text-sm leading-relaxed text-muted">
                {t(`sections.howItWorks.${id}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

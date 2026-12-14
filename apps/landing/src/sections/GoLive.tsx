// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';

const STEPS = ['signUp', 'verify', 'program', 'build', 'live'] as const;

/** The order really matters here (verification comes before any key), so the steps keep their numbers. */
export default function GoLive() {
  return (
    <section className="border-t border-[var(--line)] py-24">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <p className="kicker">{t('sections.goLive.kicker')}</p>
        <h2 className="heading mt-3 text-3xl sm:text-4xl">{t('sections.goLive.title')}</h2>
        <ol
          data-reveal
          className="mt-12 grid border-t border-[var(--line)] sm:grid-cols-2 lg:grid-cols-5"
        >
          {STEPS.map((id, index) => (
            <li
              key={id}
              className="border-b border-[var(--line)] py-6 pr-6 lg:border-b-0 lg:border-l lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
            >
              <span className="font-mono text-xs text-[var(--purple)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 text-[15px] font-medium">
                {t(`sections.goLive.steps.${id}.title`)}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                {t(`sections.goLive.steps.${id}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

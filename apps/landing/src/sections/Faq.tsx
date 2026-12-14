// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';

const QUESTIONS = ['what', 'integrate', 'verified', 'ai', 'wallet', 'shared', 'cash'] as const;

export default function Faq() {
  return (
    <section id="faq" className="border-t border-[var(--line)] py-28">
      <div className="mx-auto grid max-w-[76rem] grid-cols-1 gap-12 px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:px-8">
        <div>
          <h2 className="heading text-4xl">{t('sections.faq.title')}</h2>
          <a
            href={DOCS_URL}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--purple)] hover:underline"
          >
            {t('sections.faq.lead')}
            <i className="ri-arrow-right-line" aria-hidden="true" />
          </a>
        </div>
        <div data-reveal className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {QUESTIONS.map((id) => (
            <details key={id} className="group py-5">
              <summary className="flex list-none items-center justify-between gap-6 text-[17px] font-medium">
                {t(`sections.faq.${id}.q`)}
                <i
                  className="ri-add-line chev text-xl text-[var(--muted)] transition-transform"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--muted)]">
                {t(`sections.faq.${id}.a`)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

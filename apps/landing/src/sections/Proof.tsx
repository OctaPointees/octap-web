// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';

const POINTS = [
  ['recorded', 'ri-receipt-line'],
  ['sealed', 'ri-lock-2-line'],
  ['check', 'ri-shield-check-line'],
] as const;

/** Verified, sealed days and @octap/verify. The chain is named only inside the details, on purpose. */
export default function Proof() {
  return (
    <section id="proof" className="py-24">
      <div className="max-w-320 mx-auto px-8">
        <div className="rounded-box grad-brand px-8 py-14 text-white sm:px-12">
          <div className="max-w-2xl">
            <h2 className="font-head text-4xl font-extrabold tracking-tight">
              {t('sections.proof.title')}
            </h2>
            <p className="mt-4 text-lg text-white/80">{t('sections.proof.lead')}</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {POINTS.map(([id, icon]) => (
              <article key={id} className="rounded-box bg-white/10 p-6">
                <i className={`${icon} text-2xl`} aria-hidden="true" />
                <h3 className="mt-4 font-head text-lg font-bold">
                  {t(`sections.proof.${id}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">
                  {t(`sections.proof.${id}.body`)}
                </p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <details className="max-w-2xl rounded-box bg-white/10 px-5 py-3.5 text-sm">
              <summary className="flex list-none items-center gap-2 font-semibold">
                <i className="ri-arrow-down-s-line chev transition-transform" aria-hidden="true" />
                {t('sections.proof.detailsSummary')}
              </summary>
              <p className="mt-2 leading-relaxed text-white/80">
                {t('sections.proof.detailsBody')}
              </p>
            </details>
            <a
              href={`${DOCS_URL}/guides/verify-a-sealed-day/`}
              className="btn-pill shrink-0 bg-white px-6 py-3 text-sm text-purple"
            >
              {t('sections.proof.readHow')}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

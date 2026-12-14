// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import type { CSSProperties } from 'react';
import { DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import Code from './Code';

const STEPS = [
  ['record', 'ri-receipt-line'],
  ['seal', 'ri-lock-2-line'],
  ['check', 'ri-shield-check-line'],
] as const;

/** What `npx @octap/verify` prints for a sealed day (its real output format). */
const OUTPUT = [
  '$ npx @octap/verify bundle.json',
  '',
  '✓ MATCH — 6f1c…a92e, 2026-12-13T00:00:00.000Z → 2026-12-14T00:00:00.000Z',
  '  sealed on-chain at 2026-12-14T00:05:12.000Z',
  '  1520 ledger facts, 84 audit facts',
  '',
  '$ echo $?',
  '0',
].join('\n');

/** Recorded, sealed, checked: the chain is named only inside the details, on purpose. */
export default function Proof() {
  return (
    <section id="proof" className="px-3 py-12 text-white sm:px-6">
      <div className="relative mx-auto max-w-[84rem] rounded-[2rem] px-6 py-24 lg:px-14">
        <div
          data-dark
          className="proof-dark absolute inset-0 -z-[2] rounded-[2rem]"
          aria-hidden="true"
        />
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
          <div data-reveal>
            <p className="kicker !text-[var(--bloom)]">{t('sections.proof.kicker')}</p>
            <h2 className="heading mt-3 text-4xl sm:text-5xl">{t('sections.proof.title')}</h2>
            <p className="mt-5 text-lg text-white/65">{t('sections.proof.lead')}</p>
            <ol className="mt-10 space-y-0">
              {STEPS.map(([id, icon], index) => (
                <li key={id} className="relative flex gap-4 pb-8 last:pb-0">
                  {index < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-10 bottom-1 left-[1.125rem] w-px bg-white/15"
                    />
                  )}
                  <span className="relative flex size-9 shrink-0 items-center justify-center glass rounded-full text-[var(--bloom)]">
                    <i className={icon} aria-hidden="true" />
                  </span>
                  <div className="pt-1.5">
                    <h3 className="text-[15px] font-medium">
                      {t(`sections.proof.steps.${id}.title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-white/65">
                      {t(`sections.proof.steps.${id}.body`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <div
              data-reveal
              style={{ '--d': '120ms' } as CSSProperties}
              className="code-panel overflow-hidden ring-1 ring-white/10"
            >
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-white/15" />
                  <span className="size-2.5 rounded-full bg-white/15" />
                  <span className="size-2.5 rounded-full bg-white/15" />
                </span>
              </div>
              <Code source={OUTPUT} numbers={false} />
            </div>
            <details className="mt-4 glass rounded-xl px-5 py-3.5 text-sm">
              <summary className="flex list-none items-center justify-between gap-3 font-medium">
                {t('sections.proof.detailsSummary')}
                <i
                  className="ri-add-line chev text-lg text-white/65 transition-transform"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2 leading-relaxed text-white/65">
                {t('sections.proof.detailsBody')}
              </p>
            </details>
            <a
              href={`${DOCS_URL}/guides/verify-a-sealed-day/`}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--bloom)] hover:underline"
            >
              {t('sections.proof.readHow')}
              <i className="ri-arrow-right-line" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

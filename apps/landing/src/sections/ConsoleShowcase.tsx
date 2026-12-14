// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useState } from 'react';
import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import { useScrollProgress } from './motion-hooks';

/** Real captures of the business console, with a sample store's data (`public/console/`). */
const SCREENS = ['dashboard', 'transactions', 'trace', 'vouchers', 'audit'] as const;
type Screen = (typeof SCREENS)[number];

export default function ConsoleShowcase() {
  const [screen, setScreen] = useState<Screen>('transactions');
  const host = new URL(BUSINESS_URL).host;
  // Tilted back as it comes in, flat once it's in view: the screen lands on the page.
  const [frameRef, progress] = useScrollProgress<HTMLDivElement>(0.3);
  const tilt = (1 - progress) * 16;
  return (
    <section id="console" className="console-tint border-y border-[var(--line)] py-28">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <div data-reveal className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="kicker">{t('sections.console.kicker')}</p>
            <h2 className="heading mt-3 text-4xl sm:text-5xl">{t('sections.console.title')}</h2>
            <p className="mt-5 text-lg text-[var(--muted)]">{t('sections.console.lead')}</p>
          </div>
          <a href={`${DOCS_URL}/console/overview/`} className="btn btn-quiet">
            {t('sections.console.guide')}
            <i className="ri-arrow-right-line" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-12 flex flex-wrap gap-1.5" role="tablist">
          {SCREENS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={screen === id}
              onClick={() => setScreen(id)}
              className={`h-9 rounded-full px-4 text-sm font-medium transition-colors ${
                screen === id
                  ? 'bg-[var(--ink)] text-white'
                  : 'text-[var(--muted)] hover:bg-white hover:text-[var(--ink)] hover:shadow-[inset_0_0_0_1px_var(--line)]'
              }`}
            >
              {t(`sections.console.tabs.${id}`)}
            </button>
          ))}
        </div>

        <div ref={frameRef} className="mt-5 [perspective:1400px]">
          <figure
            className="panel overflow-hidden will-change-transform"
            style={{
              transform: `rotateX(${tilt}deg) scale(${0.94 + progress * 0.06})`,
              transformOrigin: '50% 0%',
            }}
          >
            <div className="flex items-center gap-3 border-b border-[var(--line)] bg-[#f6f6f8] px-4 py-2.5">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-[#dcdce2]" />
                <span className="size-2.5 rounded-full bg-[#dcdce2]" />
                <span className="size-2.5 rounded-full bg-[#dcdce2]" />
              </span>
              <span className="mx-auto flex h-6 min-w-60 items-center justify-center gap-1.5 rounded-md bg-white px-3 font-mono text-[11px] text-[var(--muted)]">
                <i className="ri-lock-line" aria-hidden="true" />
                {host}
              </span>
              <span className="w-12" aria-hidden="true" />
            </div>
            <img
              key={screen}
              src={`/console/${screen}.webp`}
              alt={t(`sections.console.alt.${screen}`)}
              width={1440}
              height={900}
              loading="lazy"
              decoding="async"
              className="stage-enter block h-auto w-full"
            />
          </figure>
        </div>
        <p className="mt-3 text-xs text-[var(--muted)]">{t('sections.console.sample')}</p>
      </div>
    </section>
  );
}

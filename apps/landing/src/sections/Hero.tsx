// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useState, type CSSProperties } from 'react';
import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import { LiquidField } from './motion';

const INSTALL = 'npm install @octap/sdk';
const SANDBOX_PREFIX = 'octap_test_';

const s = (key: string) => t(`sections.hero.stack.${key}`);
/** The layers OctaP runs, bottom to top, with the business's own app on top. */
const LAYERS = [
  ['records', 'ri-shield-check-line'],
  ['points', 'ri-copper-coin-line'],
  ['vouchers', 'ri-coupon-3-line'],
  ['campaigns', 'ri-vip-crown-2-line'],
] as const;
/** API calls leaving the app, spread over its face (x, y in % of the slab). */
const CALLS = [
  [24, 34],
  [66, 28],
  [46, 62],
  [80, 58],
  [34, 78],
  [58, 44],
];

/**
 * The concept in one object: a stack of glass layers that OctaP runs (points, vouchers, campaigns
 * and levels, on sealed records), with your app on top and its calls running down through them.
 */
function PlatformStack() {
  return (
    <figure aria-label={s('label')} className="chain-scene">
      <div className="chain-rig">
        <span className="chain-core" aria-hidden="true" />
        {LAYERS.map(([id, icon], i) => (
          <div key={id} className="slab" style={{ '--z': i } as CSSProperties} aria-hidden="true">
            <i className={`${icon} text-xl text-[var(--bloom)]`} />
            <span className="heading mt-auto text-lg">{s(`${id}.title`)}</span>
          </div>
        ))}
        <div
          className="slab slab-today"
          style={{ '--z': LAYERS.length } as CSSProperties}
          aria-hidden="true"
        >
          <i className="ri-code-s-slash-line text-xl" />
          <span className="heading mt-auto text-lg">{s('app.title')}</span>
          <span className="text-xs text-white/80">{s('app.body')}</span>
          {CALLS.map(([x, y], i) => (
            <span
              key={i}
              className="drop"
              style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.3}s` }}
            />
          ))}
        </div>
      </div>
      <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-white/70">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-[var(--bloom)] shadow-[0_0_10px_2px_rgb(255_138_181/0.8)]" />
          {s('legendCalls')}
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-4 rounded-[3px] border border-white/50 bg-white/10" />
          {s('legendLayers')}
        </span>
      </figcaption>
    </figure>
  );
}

function InstallLine() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="glass inline-flex h-11 items-center gap-3 rounded-full pr-1.5 pl-4 font-mono text-[13px] text-white">
      <span className="text-white/50">$</span>
      <span>{INSTALL}</span>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(INSTALL);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        }}
        className="flex h-8 items-center gap-1 rounded-full px-3 font-sans text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white"
      >
        <i className={copied ? 'ri-check-line' : 'ri-file-copy-line'} aria-hidden="true" />
        {copied ? t('sections.hero.copied') : t('sections.hero.copy')}
      </button>
    </div>
  );
}

export default function Hero() {
  return (
    <section className="relative text-white">
      {/* The liquid ground melts into the page's grid instead of ending on a hard edge. */}
      <div
        data-dark
        data-fade="0.3"
        className="hero-dark hero-melt absolute inset-0 -z-[2]"
        aria-hidden="true"
      >
        <LiquidField className="absolute inset-0 size-full" />
        <div className="hero-grain" />
      </div>
      <div className="mx-auto grid max-w-[76rem] grid-cols-1 items-center gap-12 px-6 pt-16 pb-44 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:px-8 lg:pt-20 lg:pb-52">
        <div>
          <a
            href={`${DOCS_URL}/get-started/backend-quickstart/`}
            className="stage-enter glass inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs text-white/80 transition-colors hover:text-white sm:text-sm"
          >
            <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-xs text-white">
              {SANDBOX_PREFIX}
            </span>
            {t('sections.hero.pill')}
            <i className="ri-arrow-right-line" aria-hidden="true" />
          </a>
          <h1 className="stage-enter display mt-6 text-[2.75rem] [animation-delay:80ms] sm:text-6xl lg:text-[3.75rem]">
            {t('sections.hero.titleStart')}
            <br />
            <span className="hero-accent">{t('sections.hero.titleEnd')}</span>
          </h1>
          <p className="stage-enter mt-6 max-w-[34rem] text-lg leading-relaxed text-white/75 [text-wrap:pretty] [animation-delay:160ms]">
            {t('sections.hero.lead')}
          </p>
          <div className="stage-enter mt-9 flex flex-wrap items-center gap-3 [animation-delay:240ms]">
            <a href={BUSINESS_URL} className="btn btn-light">
              {t('sections.hero.getStarted')}
              <i className="ri-arrow-right-line" aria-hidden="true" />
            </a>
            <a href={DOCS_URL} className="btn btn-glass">
              {t('sections.hero.readTheDocs')}
            </a>
          </div>
          <div className="stage-enter mt-6 [animation-delay:300ms]">
            <InstallLine />
          </div>
        </div>
        <div className="stage-enter [animation-delay:380ms]">
          <PlatformStack />
        </div>
      </div>
    </section>
  );
}

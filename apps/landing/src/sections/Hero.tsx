// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useEffect, useState, type CSSProperties } from 'react';
import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import Code from './Code';

const STEPS = ['earn', 'webhook', 'console', 'seal', 'verify'] as const;
type Step = (typeof STEPS)[number];
const STEP_MS = 4200;
const INSTALL = 'npm install @octap/sdk';

const u = (key: string) => t(`sections.hero.ui.${key}`);

const EARN = [
  'const earn = await client.earnPoints({',
  '  organizationEndUserId: memberId,',
  '  purchaseAmount: 100000,',
  "  idempotencyKey: 'order-4821',",
  '});',
  '',
  "// { status: 'PENDING', estimatedPoints: 1000 }",
].join('\n');

const WEBHOOK = [
  'POST /webhooks/octap',
  'x-octap-event-type: credits.earn.confirmed',
  'x-octap-webhook-signature: t=1765670712,v1=9f3a…c21e',
  '',
  '{',
  '  "type": "credits.earn.confirmed",',
  '  "data": { "pointsAmount": 1000 }',
  '}',
].join('\n');

const VERIFY = [
  '$ npx @octap/verify bundle.json',
  '',
  '✓ MATCH — 6f1c…a92e, 2026-12-13T00:00:00.000Z → 2026-12-14T00:00:00.000Z',
  '  sealed on-chain at 2026-12-14T00:05:12.000Z',
  '  1520 ledger facts, 84 audit facts',
].join('\n');

function ConsoleStage() {
  const rows = [
    ['earn', 'ri-add-circle-line', '+1.000', 'today', 'wait'],
    ['claim', 'ri-coupon-3-line', '−15.000', 'yesterday', 'ok'],
    ['redeem', 'ri-shopping-bag-3-line', '−4.200', 'yesterday', 'ok'],
    ['earn', 'ri-add-circle-line', '+860', 'yesterday', 'ok'],
  ] as const;
  return (
    <div className="panel-flat overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <span className="text-sm font-medium">{u('transactions')}</span>
        <span className="flex h-7 w-44 items-center gap-1.5 rounded-md bg-[#f5f5f7] px-2.5 text-xs text-[var(--muted)]">
          <i className="ri-search-line" aria-hidden="true" />
          {u('search')}
        </span>
      </div>
      <ul>
        {rows.map(([kind, icon, amount, when, state], index) => (
          <li
            key={index}
            className={`flex items-center gap-3 border-b border-[var(--line)] px-4 py-2.5 last:border-0 ${index === 0 ? 'bg-[var(--tint)]' : ''}`}
          >
            <i className={`${icon} text-base text-[var(--purple)]`} aria-hidden="true" />
            <span className="flex-1 text-sm">{u(kind)}</span>
            <span className="w-20 text-xs text-[var(--muted)]">{u(when)}</span>
            <span className="w-24 text-right font-mono text-[13px] tabular-nums">{amount}</span>
            <span className="flex w-24 justify-end">
              <span className={`badge ${state === 'ok' ? 'badge-ok' : 'badge-wait'}`}>
                <i
                  className={state === 'ok' ? 'ri-shield-check-fill' : 'ri-time-line'}
                  aria-hidden="true"
                />
                {state === 'ok' ? u('verified') : u('verifying')}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SealStage() {
  return (
    <div className="panel-flat p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs text-[var(--muted)]">{u('sealedDay')}</div>
          <div className="heading mt-1 text-2xl">{u('sealedDate')}</div>
          <div className="mt-1 text-sm text-[var(--muted)]">
            {u('records')} · {u('sealedAt')}
          </div>
        </div>
        <span className="badge badge-ok">
          <i className="ri-shield-check-fill" aria-hidden="true" />
          {u('verified')}
        </span>
      </div>
      <ul className="mt-5 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
        <li className="flex items-center gap-2">
          <i className="ri-google-fill text-[var(--muted)]" aria-hidden="true" />
          {u('driveCopy')}
          <i className="ri-check-line ml-auto text-[var(--ok)]" aria-hidden="true" />
        </li>
        <li className="flex items-center gap-2">
          <i className="ri-refresh-line text-[var(--muted)]" aria-hidden="true" />
          {u('dailyCheck')}
          <i className="ri-check-line ml-auto text-[var(--ok)]" aria-hidden="true" />
        </li>
      </ul>
      <span className="btn btn-quiet mt-5 h-9 px-3.5 text-sm">
        <i className="ri-download-2-line" aria-hidden="true" />
        {u('download')}
      </span>
    </div>
  );
}

function Stage({ step }: { step: Step }) {
  if (step === 'console') return <ConsoleStage />;
  if (step === 'seal') return <SealStage />;
  const source = step === 'earn' ? EARN : step === 'webhook' ? WEBHOOK : VERIFY;
  return (
    <div className="code-panel overflow-hidden">
      <Code source={source} numbers={step === 'earn'} />
    </div>
  );
}

/** One earn, from the server call to an auditor's check: the product's whole promise in five frames. */
function LiveDemo() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [active, playing]);

  const step = STEPS[active];
  return (
    <figure aria-label={t('sections.hero.demoLabel')} className="panel relative p-2">
      <div
        className="flex items-center gap-1 overflow-x-auto rounded-[10px] bg-[#f6f6f8] p-1"
        role="tablist"
      >
        {STEPS.map((id, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={index === active}
            onClick={() => setActive(index)}
            className={`relative flex-1 overflow-hidden whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
              index === active
                ? 'bg-white text-[var(--ink)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <span className="mr-1 font-mono text-[11px] text-[var(--muted)]">{index + 1}</span>
            {t(`sections.hero.steps.${id}`)}
            {index === active && (
              <span
                key={`${active}-${playing}`}
                aria-hidden="true"
                style={{ '--step-ms': `${STEP_MS}ms` } as CSSProperties}
                className={`step-bar absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-[var(--purple)] ${playing ? '' : 'paused'}`}
              />
            )}
          </button>
        ))}
      </div>
      <div className="relative flex min-h-[15.5rem] flex-col justify-center p-3">
        <div key={step} className="stage-enter">
          <Stage step={step} />
        </div>
      </div>
      <figcaption className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3 text-sm text-[var(--muted)]">
        <span key={step} className="stage-enter">
          {t(`sections.hero.captions.${step}`)}
        </span>
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          aria-label={playing ? t('sections.hero.pause') : t('sections.hero.play')}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[#f2f2f5]"
        >
          <i className={playing ? 'ri-pause-fill' : 'ri-play-fill'} aria-hidden="true" />
        </button>
      </figcaption>
    </figure>
  );
}

function InstallLine() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-8 inline-flex h-11 items-center gap-3 rounded-full border border-[var(--line)] bg-white/80 pr-1.5 pl-4 font-mono text-[13px] backdrop-blur">
      <span className="text-[var(--muted)]">$</span>
      <span>{INSTALL}</span>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(INSTALL);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        }}
        className="flex h-8 items-center gap-1 rounded-full px-3 font-sans text-xs font-medium text-[var(--muted)] hover:bg-[#f2f2f5] hover:text-[var(--ink)]"
      >
        <i className={copied ? 'ri-check-line' : 'ri-file-copy-line'} aria-hidden="true" />
        {copied ? t('sections.hero.copied') : t('sections.hero.copy')}
      </button>
    </div>
  );
}

export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden">
      <div className="aurora -z-10" aria-hidden="true" />
      <div className="mx-auto grid max-w-[76rem] grid-cols-1 items-center gap-14 px-6 pt-16 pb-20 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:px-8 lg:pt-24 lg:pb-28">
        <div>
          <h1 className="display text-[2.75rem] sm:text-6xl lg:text-[4.25rem]">
            {t('sections.hero.titleStart')}
            <br />
            <span className="text-[var(--purple)]">{t('sections.hero.titleEnd')}</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-[var(--muted)]">
            {t('sections.hero.lead')}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href={BUSINESS_URL} className="btn btn-primary">
              {t('sections.hero.getStarted')}
              <i className="ri-arrow-right-line" aria-hidden="true" />
            </a>
            <a href={DOCS_URL} className="btn btn-quiet">
              {t('sections.hero.readTheDocs')}
            </a>
          </div>
          <InstallLine />
        </div>
        <LiveDemo />
      </div>
    </section>
  );
}

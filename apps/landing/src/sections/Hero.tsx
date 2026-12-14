// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';

const v = (key: string) => t(`sections.hero.visual.${key}`);

/** API text, the same in every language. */
const API = {
  method: 'POST',
  path: ' /v1/credits/earn',
  body: '{ "purchaseAmount": 100000, "idempotencyKey": "order-4821" }',
  status: '201',
  response: '  { "status": "PENDING", "estimatedPoints": 1000 }',
  event: 'credits.earn.confirmed',
  eventBody: '  { "pointsEarned": 1000 }',
  sdk: '@octap/sdk',
};

/** One earn as a developer sees it: the call, its answer, the webhook, then the row in the console. */
function PlatformPreview() {
  return (
    <figure
      aria-label={t('sections.hero.visualLabel')}
      className="relative mx-auto w-full max-w-130"
    >
      <div className="code-sample overflow-hidden rounded-box bg-[#1d1330] text-[13px] leading-relaxed text-[#e7defb] shadow-float">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-2.5 text-xs">
          <span className="text-bloom">{v('request')}</span>
          <span className="text-white/50">{API.sdk}</span>
        </div>
        <pre className="overflow-x-auto px-5 py-3">
          <code>
            <span className="text-[#7ee0b5]">{API.method}</span>
            {API.path}
            {'\n'}
            {API.body}
          </code>
        </pre>
        <div className="border-t border-white/10 px-5 py-2.5 text-xs text-bloom">
          {v('response')}
        </div>
        <pre className="overflow-x-auto px-5 pb-3">
          <code>
            <span className="text-[#7ee0b5]">{API.status}</span>
            {API.response}
          </code>
        </pre>
        <div className="border-t border-white/10 px-5 py-2.5 text-xs text-bloom">
          {v('webhook')}
        </div>
        <pre className="overflow-x-auto px-5 pb-10">
          <code>
            <span className="text-[#ffd479]">{API.event}</span>
            {API.eventBody}
          </code>
        </pre>
      </div>

      <div className="relative -mt-6 ml-10 rounded-box border border-line bg-surface shadow-float-sm sm:-mr-6">
        <div className="border-b border-line px-5 py-3 font-head text-sm font-bold">
          {v('transactions')}
        </div>
        <ul className="divide-y divide-line">
          <li className="flex items-center gap-4 px-5 py-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-field bg-tint text-purple">
              <i className="ri-add-circle-line" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{v('earn')}</div>
              <div className="text-xs text-muted">{v('order')}</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold tabular-nums">{v('points')}</div>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#e7f6ec] px-2 py-0.5 text-xs font-semibold text-[#1d7a3e]">
                <i className="ri-shield-check-fill" aria-hidden="true" />
                {v('verified')}
              </span>
            </div>
          </li>
          <li className="flex items-center gap-4 px-5 py-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-field bg-tint text-purple">
              <i className="ri-shopping-bag-3-line" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{v('redeem')}</div>
              <div className="text-xs text-muted">
                {v('redeemOrder')} · {v('today')}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold tabular-nums">{v('redeemPoints')}</div>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#fff4dc] px-2 py-0.5 text-xs font-semibold text-[#8a5a00]">
                <i className="ri-time-line" aria-hidden="true" />
                {v('verifying')}
              </span>
            </div>
          </li>
        </ul>
        <div className="flex items-center gap-2 rounded-b-box bg-tint px-5 py-2.5 text-xs font-medium text-purple">
          <i className="ri-lock-2-line" aria-hidden="true" />
          {v('sealedDay')}
        </div>
      </div>
    </figure>
  );
}

export default function Hero() {
  return (
    <section
      className="relative overflow-hidden pt-20 pb-24"
      style={{ background: 'linear-gradient(180deg, #FDF1F8 0%, #FAFAFA 100%)' }}
    >
      <div className="max-w-320 mx-auto grid items-center gap-16 px-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <span className="pill-chip inline-flex px-3 py-1 text-xs">
            {t('sections.hero.eyebrow')}
          </span>
          <h1 className="mt-5 font-head text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            {t('sections.hero.titleStart')}{' '}
            <span className="grad-text">{t('sections.hero.titleAccent')}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            {t('sections.hero.lead')}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a href={BUSINESS_URL} className="btn-pill btn-primary px-7 py-3.5 text-sm">
              {t('sections.hero.getStarted')}
            </a>
            <a
              href={DOCS_URL}
              className="btn-pill btn-outline group inline-flex items-center gap-1.5 border px-6 py-3.5 text-sm"
            >
              {t('sections.hero.readTheDocs')}
              <i
                className="ri-arrow-right-line transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
        <div className="lg:col-span-6 lg:pl-6">
          <PlatformPreview />
        </div>
      </div>
    </section>
  );
}

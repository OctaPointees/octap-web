// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { BUSINESS_URL, DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';

const v = (key: string) => t(`sections.hero.visual.${key}`);

/** The product as it looks: two rows of the console's Transactions, one sealed and one from today. */
function ConsolePreview() {
  return (
    <figure
      aria-label={t('sections.hero.visualLabel')}
      className="relative mx-auto w-full max-w-130"
    >
      <div className="rounded-box border border-line bg-surface shadow-float">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="font-head text-sm font-bold">{v('transactions')}</span>
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-line" />
            <span className="size-2.5 rounded-full bg-line" />
            <span className="size-2.5 rounded-full bg-line" />
          </span>
        </div>
        <ul className="divide-y divide-line">
          <li className="flex items-center gap-4 px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-tint text-purple">
              <i className="ri-add-circle-line text-lg" aria-hidden="true" />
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
          <li className="flex items-center gap-4 px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-tint text-purple">
              <i className="ri-shopping-bag-3-line text-lg" aria-hidden="true" />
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
        <div className="flex items-center gap-2 rounded-b-box bg-tint px-5 pt-3 pb-10 text-xs font-medium text-purple">
          <i className="ri-lock-2-line" aria-hidden="true" />
          {v('sealedDay')}
        </div>
      </div>

      <div className="absolute top-full right-10 -mt-7 hidden w-52 rounded-box border border-line bg-surface p-4 shadow-float-sm sm:block">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">
          {v('voucher')}
        </div>
        <div className="mt-1 font-head text-base font-bold">{v('voucherName')}</div>
        <div className="mt-2 inline-flex rounded-field bg-tint px-2 py-1 text-xs font-bold text-purple">
          {v('voucherPrice')}
        </div>
      </div>
      <div className="absolute -top-8 -right-6 hidden rounded-box border border-line bg-surface px-4 py-3 shadow-float-sm sm:block">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">{v('level')}</div>
        <div className="mt-0.5 flex items-center gap-1.5 font-head text-base font-bold">
          <i className="ri-vip-crown-2-fill text-amber" aria-hidden="true" />
          {v('levelName')}
        </div>
      </div>
    </figure>
  );
}

export default function Hero() {
  return (
    <section
      className="relative overflow-hidden pt-20 pb-28"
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
        <div className="lg:col-span-6 lg:pl-8">
          <ConsolePreview />
        </div>
      </div>
    </section>
  );
}

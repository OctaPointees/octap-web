// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out.
'use no memo';

import { useEffect, useState } from 'react';
import { dateLocale, fmt, t } from '@octap/shared/i18n';
import { BUSINESS_URL, CORE_API_URL } from '../config';
import { CONTACT_EMAIL } from '../legal/content';
import SiteFooter from '../sections/SiteFooter';
import SiteHeader from '../sections/SiteHeader';
import {
  FEATURES,
  LIMITS,
  addedFeatures,
  fetchPlans,
  planKind,
  suggestedPlan,
  type LimitKey,
  type PublicPlan,
} from './plans';

type Load = { state: 'loading' } | { state: 'ready'; plans: PublicPlan[] } | { state: 'failed' };

const featureLabel = (feature: string) => {
  const entry = FEATURES.find(([id]) => id === feature);
  return entry ? t(`license.license.${entry[1]}`) : feature;
};
const featureHint = (feature: string) => t(`plans.features.${feature.replace('.', '_')}`);

/** "3, 6 or 12" in English, "3, 6 hoặc 12" in Vietnamese. */
const termList = (months: number[]) =>
  new Intl.ListFormat(dateLocale(), { style: 'long', type: 'disjunction' }).format(
    months.map(String),
  );

/** A limit as the page shows it: a number, Unlimited, or a dash where the feature is missing. */
function limitValue(plan: PublicPlan, key: LimitKey): string {
  if (key === 'assistantTokensMonthly' && !plan.entitlements.features.includes('assistant'))
    return '—';
  const value = plan.entitlements.limits[key];
  return value === null || value === undefined ? t('plans.unlimited') : fmt.number(value);
}

/** octap.biz/plans: Core's plan catalogue, what each plan adds and a side-by-side table. */
export default function PlansPage() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchPlans(CORE_API_URL, controller.signal)
      .then((plans) => setLoad(plans.length ? { state: 'ready', plans } : { state: 'failed' }))
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ state: 'failed' });
      });
    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="font-body antialiased bg-ground text-ink">
      <a href="#main-content" className="skip-link">
        {t('common.app.skipToContent')}
      </a>
      <SiteHeader />

      <div
        className="border-b border-line"
        style={{ background: 'linear-gradient(180deg, #FDF1F8 0%, #FFFFFF 100%)' }}
      >
        <div className="mx-auto max-w-[76rem] px-6 py-16 lg:px-8">
          <h1 className="heading text-4xl sm:text-5xl">{t('plans.title')}</h1>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-muted">{t('plans.lead')}</p>
        </div>
      </div>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[76rem] px-6 py-14 lg:px-8">
        {load.state === 'loading' && <Loading />}
        {load.state === 'failed' && (
          <Failed
            onRetry={() => {
              setLoad({ state: 'loading' });
              setAttempt(attempt + 1);
            }}
          />
        )}
        {load.state === 'ready' && <Plans plans={load.plans} />}
      </main>

      <SiteFooter />
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      <span className="sr-only">{t('plans.loading')}</span>
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className="panel-flat h-96 animate-pulse bg-tint" />
      ))}
    </div>
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="panel-flat mx-auto max-w-xl p-8 text-center">
      <p className="font-medium">{t('plans.failed')}</p>
      <p className="mt-2 text-sm text-muted">{t('plans.failedHint')}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={onRetry} className="btn btn-primary">
          {t('plans.retry')}
        </button>
        <a href={BUSINESS_URL} className="btn btn-quiet">
          {t('plans.openConsole')}
        </a>
      </div>
    </div>
  );
}

function Plans({ plans }: { plans: PublicPlan[] }) {
  const suggested = suggestedPlan(plans);
  return (
    <>
      <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan, index) => (
          <PlanCard
            key={`${plan.tier}-${plan.name}`}
            plan={plan}
            previous={plans[index - 1]}
            suggested={plan === suggested}
          />
        ))}
      </div>
      <p className="mt-6 text-sm text-muted">{t('plans.everyPlan')}</p>
      <Comparison plans={plans} />
      <p className="mt-6 max-w-[70ch] text-sm leading-relaxed text-muted">
        {t('plans.limitsNote')}
      </p>
    </>
  );
}

function Price({ plan, dark }: { plan: PublicPlan; dark: boolean }) {
  const kind = planKind(plan);
  const sub = dark ? 'text-white/70' : 'text-muted';
  if (kind === 'trial')
    return (
      <>
        <p className="heading text-3xl">{t('plans.free')}</p>
        <p className={`mt-1 text-sm ${sub}`}>
          {t('plans.forDays', { count: plan.durationDays ?? 14 })}
        </p>
      </>
    );
  if (kind === 'contract')
    return (
      <>
        <p className="heading text-3xl">{t('plans.contract')}</p>
        <p className={`mt-1 text-sm ${sub}`}>{t('plans.contractHint')}</p>
      </>
    );
  return (
    <>
      <p className="heading whitespace-nowrap text-3xl">{fmt.vnd(plan.monthlyPriceVnd)}</p>
      <p className={`mt-1 text-sm ${sub}`}>
        {t('plans.terms', { months: termList(plan.termMonthsAllowed) })}
      </p>
    </>
  );
}

function PlanCard({
  plan,
  previous,
  suggested,
}: {
  plan: PublicPlan;
  previous: PublicPlan | undefined;
  suggested: boolean;
}) {
  const kind = planKind(plan);
  const added = previous ? addedFeatures(plan, previous) : plan.entitlements.features;
  const listed = FEATURES.map(([id]) => id).filter((id) => added.includes(id));
  const dark = suggested;
  const muted = dark ? 'text-white/70' : 'text-muted';
  const cta =
    kind === 'trial'
      ? { label: t('plans.ctaTrial'), href: BUSINESS_URL }
      : kind === 'contract'
        ? { label: t('plans.ctaContract'), href: `mailto:${CONTACT_EMAIL}` }
        : { label: t('plans.ctaMonthly', { name: plan.name }), href: BUSINESS_URL };

  return (
    <section
      aria-labelledby={`plan-${plan.tier}`}
      className={
        dark
          ? 'relative flex flex-col rounded-[14px] bg-(--code) p-7 text-white shadow-xl'
          : 'panel-flat relative flex flex-col p-7'
      }
    >
      {suggested && (
        <span className="absolute -top-3 left-7 rounded-full bg-purple px-3 py-1 text-xs font-medium text-white">
          {t('plans.suggested')}
        </span>
      )}
      <h2 id={`plan-${plan.tier}`} className="font-head text-lg font-semibold">
        {plan.name}
      </h2>
      <p className={`mt-1 min-h-10 text-sm ${muted}`}>{t(`plans.pitch.${plan.tier}`)}</p>
      <div className="mt-5">
        <Price plan={plan} dark={dark} />
      </div>

      <ul className="mt-6 space-y-2 text-sm">
        <li className={muted}>
          {plan.entitlements.limits.transactionsMonthly !== null
            ? t('plans.transactionsLine', {
                count: plan.entitlements.limits.transactionsMonthly,
                value: fmt.number(plan.entitlements.limits.transactionsMonthly),
              })
            : t('plans.transactionsUnlimited')}
        </li>
        <li className={muted}>
          {plan.entitlements.limits.members !== null
            ? t('plans.membersLine', {
                count: plan.entitlements.limits.members,
                value: fmt.number(plan.entitlements.limits.members),
              })
            : t('plans.membersUnlimited')}
        </li>
      </ul>

      <div className={`mt-6 border-t pt-5 ${dark ? 'border-white/15' : 'border-line'}`}>
        <p className="text-sm font-medium">
          {previous && listed.length
            ? t('plans.everythingIn', { name: previous.name })
            : previous
              ? t('plans.sameAs', { name: previous.name })
              : t('plans.includes')}
        </p>
        {listed.length > 0 && (
          <ul className="mt-3 space-y-2.5 text-sm">
            {listed.map((feature) => (
              <li key={feature} className="flex gap-2">
                <i
                  className={`ri-check-line mt-0.5 ${dark ? 'text-bloom' : 'text-purple'}`}
                  aria-hidden="true"
                />
                <span>
                  {featureLabel(feature)}
                  <span className={`block text-xs ${muted}`}>{featureHint(feature)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex-1" />
      <a href={cta.href} className={`btn mt-7 w-full ${dark ? 'btn-light' : 'btn-quiet'}`}>
        {cta.label}
        <i className="ri-arrow-right-line" aria-hidden="true" />
      </a>
    </section>
  );
}

function Comparison({ plans }: { plans: PublicPlan[] }) {
  const cell = 'px-4 py-3 text-center';
  return (
    <section aria-labelledby="compare" className="mt-20">
      <h2 id="compare" className="heading text-3xl">
        {t('plans.compare')}
      </h2>
      <div className="relative mt-6 overflow-x-auto rounded-[14px] border border-line">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-tint">
              <th scope="col" className="px-4 py-3 text-left font-medium">
                <span className="sr-only">{t('plans.feature')}</span>
              </th>
              {plans.map((plan) => (
                <th
                  key={`${plan.tier}-${plan.name}`}
                  scope="col"
                  className={`${cell} font-semibold`}
                >
                  {plan.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line">
              <th
                scope="row"
                colSpan={plans.length + 1}
                className="px-4 pt-5 pb-2 text-left text-xs font-semibold uppercase tracking-wide text-muted"
              >
                {t('plans.featuresHeading')}
              </th>
            </tr>
            {FEATURES.map(([feature]) => (
              <tr key={feature} className="border-b border-line">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  {featureLabel(feature)}
                </th>
                {plans.map((plan) => (
                  <td key={`${plan.tier}-${plan.name}`} className={cell}>
                    {plan.entitlements.features.includes(feature) ? (
                      <>
                        <i className="ri-check-line text-lg text-purple" aria-hidden="true" />
                        <span className="sr-only">{t('plans.included')}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-muted" aria-hidden="true">
                          —
                        </span>
                        <span className="sr-only">{t('plans.notIncluded')}</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-b border-line">
              <th
                scope="row"
                colSpan={plans.length + 1}
                className="px-4 pt-5 pb-2 text-left text-xs font-semibold uppercase tracking-wide text-muted"
              >
                {t('plans.limitsHeading')}
              </th>
            </tr>
            {LIMITS.map((key) => (
              <tr key={key} className="border-b border-line last:border-b-0">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  {t(`plans.limits.${key}`)}
                </th>
                {plans.map((plan) => (
                  <td
                    key={`${plan.tier}-${plan.name}`}
                    className={`${cell} font-mono tabular-nums`}
                  >
                    {limitValue(plan, key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

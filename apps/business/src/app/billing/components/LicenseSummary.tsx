import type { CSSProperties } from 'react';
import { Check, Minus } from 'phosphor-react';
import type { LicenseDto, LicenseUsage } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { Card } from '@/components/shared/Display';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import {
  FEATURE_LABELS,
  FEATURES,
  metersOf,
  SOURCE_LABELS,
  STATE_LABELS,
  STATE_TONES,
  termRange,
  type LicenseStateOrNone,
  type Meter,
} from '../domain/license';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

export function LicenseStateBadge({ state }: { state: LicenseStateOrNone }) {
  return (
    <span className={cn('badge badge-soft badge-sm whitespace-nowrap', STATE_TONES[state])}>
      {STATE_LABELS[state]}
    </span>
  );
}

/**
 * The license in force: plan and price, dates, where it came from, and what it includes. Turning a
 * feature off keeps what already exists working.
 */
export function LicenseCard({
  license,
  monthlyPriceVnd,
}: {
  license: LicenseDto;
  /** The plan's price, when the plan list has it. */
  monthlyPriceVnd?: number;
}) {
  const days = license.daysLeft;
  const included = new Set(license.entitlements.features);
  return (
    <section className="animate-rise flex flex-col rounded-box border border-base-300 bg-base-100 p-6">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium opacity-70">
          {t('billing.licenseSummary.currentLicense')}
        </h2>
        <LicenseStateBadge state={license.state} />
      </header>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-2xl font-bold tracking-tight">{license.planName}</span>
        {monthlyPriceVnd !== undefined && (
          <span className="text-sm tabular-nums opacity-70">
            {fmtVnd(monthlyPriceVnd)} {t('billing.checkout.perMonth')}
          </span>
        )}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 border-y border-base-300 py-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="opacity-70">{t('billing.licenseSummary.term')}</dt>
          <dd className="mt-0.5 tabular-nums">{termRange(license.startsAt, license.endsAt)}</dd>
        </div>
        <div>
          <dt className="opacity-70">
            {license.state === 'ACTIVE'
              ? t('billing.licenseSummary.timeLeft')
              : t('billing.licenseSummary.newTransactionsStop')}
          </dt>
          <dd className="mt-0.5 font-bold tabular-nums">
            {license.state === 'ACTIVE'
              ? days <= 0
                ? t('billing.licenseSummary.endsToday')
                : countOf(days, 'day')
              : license.state === 'GRACE'
                ? fmtDate(license.graceEndsAt)
                : t('billing.licenseSummary.sinceGraceendsat', {
                    graceEndsAt: fmtDate(license.graceEndsAt),
                  })}
          </dd>
        </div>
        <div>
          <dt className="opacity-70">{t('billing.licenseSummary.howYouGotIt')}</dt>
          <dd className="mt-0.5">{SOURCE_LABELS[license.source]}</dd>
        </div>
      </dl>

      {license.state === 'GRACE' && (
        <p className="mt-3 text-sm text-warning">
          {t('billing.licenseSummary.nothingIsRefusedDuringThe7', {
            graceEndsAt: fmtDate(license.graceEndsAt),
          })}
        </p>
      )}
      {license.state === 'EXPIRED' && (
        <p className="mt-3 text-sm text-error">
          {t('billing.licenseSummary.newEarnsAndPaidVoucherClaims')}
        </p>
      )}

      <h3 className="mt-4 text-xs font-medium opacity-70">
        {t('billing.licenseSummary.includedInPlanname', {
          planName: license.planName,
        })}
      </h3>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {FEATURES.map((feature) => {
          const on = included.has(feature);
          return (
            <li
              key={feature}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-field px-2 py-1 text-xs font-medium',
                on ? 'bg-success/10' : 'bg-base-200 opacity-70',
              )}
            >
              {on ? (
                <Check size={12} weight="bold" className="text-success" aria-hidden />
              ) : (
                <Minus size={12} weight="bold" aria-hidden />
              )}
              {FEATURE_LABELS[feature]}
              <span className="sr-only">
                {on
                  ? t('billing.licenseSummary.included')
                  : t('billing.licenseSummary.notIncluded')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The gauge's half circle: centre (60, 60), radius 50. */
const GAUGE_ARC = 'M 10 60 A 50 50 0 0 1 110 60';

/** A point on the gauge's circle, `share` of the way round the half circle from the left. */
const gaugePoint = (share: number, radius: number) => ({
  x: 60 - radius * Math.cos(Math.PI * share),
  y: 60 - radius * Math.sin(Math.PI * share),
});

/**
 * One limit as a half-circle gauge, with the 100% mark where a limit runs on past it. The arc fills
 * from empty when it first shows, after its card has come in, and moves from value to value after.
 */
function UsageGauge({ meter, order }: { meter: Meter; order: number }) {
  const { label, used, allowed, percent, capPercent, tone } = meter;
  const fill = percent === null ? 0 : Math.min(100, (percent / capPercent) * 100);
  const limitShare = 100 / capPercent;
  const tickFrom = gaugePoint(limitShare, 41);
  const tickTo = gaugePoint(limitShare, 59);
  return (
    <div className="flex flex-col items-center gap-1 rounded-box border border-base-300 px-3 pt-5 pb-4">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={allowed ?? undefined}
        aria-valuenow={used}
        aria-valuetext={
          allowed === null
            ? t('billing.licenseSummary.usedUnlimited', { used: fmtNumber(used) })
            : t('billing.licenseSummary.usedOf', {
                used: fmtNumber(used),
                allowed: fmtNumber(allowed),
              })
        }
        className="relative w-full max-w-40"
      >
        <svg viewBox="0 0 120 66" className="block w-full" aria-hidden>
          <path
            d={GAUGE_ARC}
            pathLength={100}
            fill="none"
            strokeWidth={10}
            strokeLinecap="round"
            className="stroke-base-300"
          />
          {allowed !== null && fill > 0 && (
            <path
              d={GAUGE_ARC}
              pathLength={100}
              fill="none"
              strokeWidth={10}
              strokeLinecap="round"
              // Through a variable, not an inline stroke-dasharray: an inline value would outrank
              // the starting one, and the arc wouldn't fill in. The cast: React's style type has no
              // custom properties.
              style={
                {
                  '--gauge-fill': `${fill} 100`,
                  transitionDelay: `${260 + order * 70}ms`,
                } as CSSProperties
              }
              className={cn(
                'transition-[stroke-dasharray] duration-700 ease-move [stroke-dasharray:var(--gauge-fill)] starting:[stroke-dasharray:0_100]',
                {
                  'stroke-primary': tone === 'neutral',
                  'stroke-warning': tone === 'warning',
                  'stroke-error': tone === 'error',
                },
              )}
            />
          )}
          {allowed !== null && capPercent > 100 && (
            // The limit itself; the gauge runs on to where Core stops.
            <line
              x1={tickFrom.x}
              y1={tickFrom.y}
              x2={tickTo.x}
              y2={tickTo.y}
              strokeWidth={2}
              className="stroke-base-content/50"
            />
          )}
        </svg>
        <span
          className={cn(
            'absolute inset-x-0 bottom-0 text-center text-2xl leading-none font-bold tabular-nums',
            {
              'text-warning': tone === 'warning',
              'text-error': tone === 'error',
              'opacity-60': allowed === null,
            },
          )}
        >
          {allowed === null ? '∞' : `${percent}%`}
        </span>
      </div>
      <span className="mt-1 text-sm font-medium">{label}</span>
      <span className="text-xs tabular-nums opacity-60">
        {allowed === null
          ? t('billing.licenseSummary.usedUnlimitedShort', { used: fmtNumber(used) })
          : `${fmtNumber(used)} / ${fmtNumber(allowed)}`}
      </span>
    </div>
  );
}

/**
 * What is used of each limit. Transactions count this license month, which starts on the day the
 * license did, not on the 1st; the rest are counted as they stand.
 */
export function UsageCard({ license, usage }: { license: LicenseDto; usage: LicenseUsage }) {
  const meters = metersOf(license.entitlements.limits, usage);
  return (
    <Card
      title={t('billing.licenseSummary.usage')}
      actions={
        <span className="text-xs opacity-60">
          {t('billing.licenseSummary.licenseMonthPeriodstartPeriodend', {
            periodStart: fmtDate(usage.periodStart),
            // Core's end is exclusive: the month's last day is the one before.
            periodEnd: fmtDate(new Date(Date.parse(usage.periodEnd) - 1).toISOString()),
          })}
        </span>
      }
      className="animate-rise [animation-delay:120ms]"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {meters.map((meter, order) => (
          <UsageGauge key={meter.key} meter={meter} order={order} />
        ))}
      </div>
      <p className="mt-4 text-xs opacity-60">
        {t('billing.licenseSummary.transactionsResetEachLicenseMonthAnd')}
      </p>
    </Card>
  );
}

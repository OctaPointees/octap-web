import { useState, type ReactNode } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router';
import { SeriesChart } from '@octap/shared/components/charts';
import type { OnboardingFunnelStep, PlatformOnboardingMetricsResponse } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { dateFnsLocale, t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { useOnboardingMetrics } from './hooks';
import { AccountLimits } from './AccountLimits';
import { IdentityAccess } from './IdentityAccess';
import { isEkycReason, reasonCheck, reasonLabel } from '../verifications/reasons';
import { VERIFICATIONS_PATH } from '../requests/queue';

type Metrics = PlatformOnboardingMetricsResponse;

const PERIODS = [7, 30, 90] as const;

const STEP_LABEL = (step: OnboardingFunnelStep) => t(`dashboard.onboarding.steps.${step}`);

/** Why the details step refused, as Core names it (`onboarding-monitor.service`). */
const DETAILS_REFUSALS = new Set([
  'register_unreachable',
  'national_id_taken',
  'tax_id_taken',
  'tax_id_not_registered',
  'company_not_operating',
  'terms_other_domain',
  'terms_page_problem',
  'website_problem',
  'conflict',
  'invalid_input',
  'error',
]);
/** A code from Core in words: the details step's translated, eKYC's (`face_mismatch`) spaced out. */
const REFUSAL_LABEL = (code: string) =>
  DETAILS_REFUSALS.has(code)
    ? t(`dashboard.onboarding.refusals.${code}`)
    : isEkycReason(code)
      ? reasonLabel(code)
      : code.replaceAll('_', ' ');

const percent = (part: number, whole: number) =>
  whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`;
const share = (value: number | null) => (value === null ? '–' : `${Math.round(value * 100)}%`);
const score = (value: number | null) => (value === null ? '–' : value.toFixed(2));
const ms = (value: number | null) =>
  value === null ? '–' : value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`;
const ago = (iso: string) =>
  formatDistanceToNow(new Date(iso), { addSuffix: true, locale: dateFnsLocale() });

/**
 * `/onboarding`: the System Admin's eKYC and eKYB monitor. Where the people who signed in during
 * the period stopped, why the details step refused them, how eKYC and its service did, the
 * business registration certificates, the review queue, and who is stuck where.
 */
export function OnboardingPage() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const metrics = useOnboardingMetrics(days);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="join self-start" role="group" aria-label={t('dashboard.onboarding.period')}>
        {PERIODS.map((period) => (
          <button
            key={period}
            type="button"
            className={cn('btn join-item btn-sm', period === days && 'btn-active')}
            aria-pressed={period === days}
            onClick={() => setDays(period)}
          >
            {t('dashboard.onboarding.lastNDays', { n: period })}
          </button>
        ))}
      </div>
      {metrics.isPending ? (
        <p className="text-sm opacity-70">{t('dashboard.onboarding.loading')}</p>
      ) : metrics.isError ? (
        <div role="alert" className="alert alert-error">
          {metrics.error instanceof Error
            ? metrics.error.message
            : t('dashboard.onboarding.couldNotBeLoaded')}
          <Button className="btn-sm" onClick={() => void metrics.refetch()}>
            {t('dashboard.onboarding.retry')}
          </Button>
        </div>
      ) : (
        <Monitor data={metrics.data} />
      )}
      {/* Their own reads: they show while the figures load or fail, and `#identity-access` lands. */}
      <AccountLimits />
      <IdentityAccess />
    </div>
  );
}

function Monitor({ data }: { data: Metrics }) {
  const { ekyc, reviews, certificates } = data;
  const decided = ekyc.passed + ekyc.review + ekyc.failed;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('dashboard.onboarding.ekyc')}>
          <Figure label={t('dashboard.onboarding.started')} value={String(ekyc.started)} />
          <Figure label={t('dashboard.onboarding.attempts')} value={String(ekyc.attempts)} />
          <Figure
            label={t('dashboard.onboarding.passRate')}
            value={percent(ekyc.passed, decided)}
            note={t('dashboard.onboarding.passedReviewFailed', {
              passed: ekyc.passed,
              review: ekyc.review,
              failed: ekyc.failed,
            })}
          />
          <Figure
            label={t('dashboard.onboarding.firstTry')}
            value={share(ekyc.firstTryPassRate)}
            note={
              ekyc.averageAttemptsToPass === null
                ? undefined
                : t('dashboard.onboarding.attemptsToPass', { n: ekyc.averageAttemptsToPass })
            }
          />
        </Card>
        <Card title={t('dashboard.onboarding.service')}>
          <Figure label={t('dashboard.onboarding.calls')} value={String(ekyc.service.calls)} />
          <Figure
            label={t('dashboard.onboarding.errors')}
            value={String(ekyc.service.errors)}
            note={percent(ekyc.service.errors, ekyc.service.calls)}
            warn={ekyc.service.errors > 0}
          />
          <Figure
            label={t('dashboard.onboarding.averageTime')}
            value={ms(ekyc.service.averageMs)}
          />
          <Figure label={t('dashboard.onboarding.p95Time')} value={ms(ekyc.service.p95Ms)} />
        </Card>
        <Card title={t('dashboard.onboarding.review')}>
          <Figure
            label={t('dashboard.onboarding.waiting')}
            value={String(reviews.waiting)}
            note={
              reviews.oldestWaitingSince
                ? t('dashboard.onboarding.oldest', { when: ago(reviews.oldestWaitingSince) })
                : undefined
            }
            warn={reviews.waiting > 0}
          />
          <Figure
            label={t('dashboard.onboarding.timeToDecide')}
            value={
              reviews.averageHoursToDecision === null
                ? '–'
                : t('dashboard.onboarding.hours', { n: reviews.averageHoursToDecision })
            }
          />
          <Figure
            label={t('dashboard.onboarding.decided')}
            value={String(reviews.approved + reviews.rejected)}
            note={t('dashboard.onboarding.approvedRejected', {
              approved: reviews.approved,
              rejected: reviews.rejected,
            })}
          />
          <Figure
            label={t('dashboard.onboarding.certificates')}
            value={String(
              certificates.pending +
                certificates.accepted +
                certificates.rejected +
                certificates.replaced,
            )}
            note={t('dashboard.onboarding.certificateStates', certificates)}
          />
          {reviews.waiting > 0 && (
            <Link to={VERIFICATIONS_PATH} className="link link-primary col-span-2 text-sm">
              {t('dashboard.onboarding.openTheQueue')}
            </Link>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Funnel funnel={data.funnel} />
        <div className="flex flex-col gap-4">
          <Reasons
            title={t('dashboard.onboarding.detailsRefusals')}
            description={t('dashboard.onboarding.detailsRefusalsDescription')}
            rows={data.detailsRefusals}
          />
          <Reasons
            title={t('dashboard.onboarding.ekycReasons')}
            description={t('dashboard.onboarding.ekycReasonsDescription')}
            rows={ekyc.reasons}
          />
          <Scores scores={ekyc.scores} />
        </div>
      </div>

      <Card title={t('dashboard.onboarding.daily')} wide>
        <div className="col-span-2">
          <SeriesChart
            label={t('dashboard.onboarding.daily')}
            height={240}
            series={[
              { name: t('dashboard.onboarding.signedIn'), type: 'bar' },
              { name: t('dashboard.onboarding.applied'), type: 'bar' },
              { name: t('dashboard.onboarding.ekycPassed'), type: 'line' },
            ]}
            data={data.daily.map((day) => ({
              label: day.day.slice(5),
              values: [day.signedIn, day.applied, day.ekycPassed],
            }))}
          />
        </div>
      </Card>

      <Stuck rows={data.stuck} />
    </>
  );
}

function Card({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <dl className={cn('grid gap-x-4 gap-y-4', wide ? 'grid-cols-1' : 'grid-cols-2')}>
        {children}
      </dl>
    </section>
  );
}

function Figure({
  label,
  value,
  note,
  warn,
}: {
  label: string;
  value: string;
  note?: string;
  warn?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className={cn('text-lg leading-tight font-bold tabular-nums', warn && 'text-warning')}>
        {value}
      </dd>
      {note && <dd className="text-xs opacity-60 tabular-nums">{note}</dd>}
    </div>
  );
}

/** Each step as a bar against the accounts that signed in, with how many stopped before it. */
function Funnel({ funnel }: { funnel: Metrics['funnel'] }) {
  const total = funnel[0]?.accounts ?? 0;
  // The step that lost the most people, to point at first.
  let worst = -1;
  let worstLoss = 0;
  funnel.forEach((row, index) => {
    const loss = index === 0 ? 0 : funnel[index - 1].accounts - row.accounts;
    if (loss > worstLoss) {
      worst = index;
      worstLoss = loss;
    }
  });
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="font-semibold">{t('dashboard.onboarding.funnel')}</h2>
      <p className="mb-3 text-xs opacity-60">{t('dashboard.onboarding.funnelDescription')}</p>
      {total === 0 ? (
        <p className="text-sm opacity-70">{t('dashboard.onboarding.noSignIns')}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {funnel.map((row, index) => {
            const lost = index === 0 ? 0 : funnel[index - 1].accounts - row.accounts;
            return (
              <li
                key={row.step}
                className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3"
              >
                <span className="truncate text-sm" title={STEP_LABEL(row.step)}>
                  {STEP_LABEL(row.step)}
                </span>
                <span className="h-5 rounded-field bg-base-200">
                  <span
                    className={cn(
                      'block h-full rounded-field',
                      index === worst ? 'bg-warning' : 'bg-primary',
                    )}
                    // The bar's length is the step's share of sign-ins: a value, not a design token.
                    style={{ width: `${(row.accounts / total) * 100}%` }}
                  />
                </span>
                <span className="w-28 text-right text-sm tabular-nums">
                  {row.accounts} <span className="opacity-60">{percent(row.accounts, total)}</span>
                  {lost > 0 && (
                    <span
                      className={cn(
                        'block text-xs',
                        index === worst ? 'text-warning' : 'opacity-60',
                      )}
                    >
                      {t('dashboard.onboarding.lost', { n: lost })}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Reasons({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: { reason: string; count: number }[];
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-3 text-xs opacity-60">{description}</p>
      {rows.length === 0 ? (
        <p className="text-sm opacity-70">{t('dashboard.onboarding.none')}</p>
      ) : (
        <ul className="flex flex-col gap-1.5 text-sm">
          {rows.map((row) => (
            <li key={row.reason} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate" title={reasonCheck(row.reason) ?? row.reason}>
                {REFUSAL_LABEL(row.reason)}
              </span>
              <span className="tabular-nums">
                {row.count} <span className="opacity-60">{percent(row.count, total)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Scores({ scores }: { scores: Metrics['ekyc']['scores'] }) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="font-semibold">{t('dashboard.onboarding.scores')}</h2>
      <p className="mb-3 text-xs opacity-60">{t('dashboard.onboarding.scoresDescription')}</p>
      {scores.length === 0 ? (
        <p className="text-sm opacity-70">{t('dashboard.onboarding.none')}</p>
      ) : (
        <table className="table table-sm">
          <thead>
            <tr>
              <th>{t('dashboard.onboarding.outcome')}</th>
              <th className="text-right">{t('dashboard.onboarding.faceMatch')}</th>
              <th className="text-right">{t('dashboard.onboarding.liveness')}</th>
            </tr>
          </thead>
          <tbody>
            {scores.map((row) => (
              <tr key={row.outcome}>
                <td>{t(`dashboard.onboarding.outcomes.${row.outcome}`)}</td>
                <td className="text-right tabular-nums">{score(row.faceMatch)}</td>
                <td className="text-right tabular-nums">{score(row.liveness)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Stuck({ rows }: { rows: Metrics['stuck'] }) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <h2 className="font-semibold">{t('dashboard.onboarding.stuck')}</h2>
      <p className="mb-3 text-xs opacity-60">{t('dashboard.onboarding.stuckDescription')}</p>
      {rows.length === 0 ? (
        <p className="text-sm opacity-70">{t('dashboard.onboarding.noneStuck')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>{t('dashboard.onboarding.account')}</th>
                <th>{t('dashboard.onboarding.stoppedAfter')}</th>
                <th className="text-right">{t('dashboard.onboarding.since')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId}>
                  <td>
                    <span className="block font-medium">{row.name}</span>
                    <span className="block text-xs opacity-60">{row.email}</span>
                  </td>
                  <td>{STEP_LABEL(row.lastStep)}</td>
                  <td className="text-right whitespace-nowrap" title={row.since}>
                    {ago(row.since)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

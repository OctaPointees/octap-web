import {
  ArrowSquareOut,
  CheckCircle,
  Question,
  ShieldCheck,
  ShieldWarning,
  WarningCircle,
  XCircle,
  type Icon,
} from 'phosphor-react';
import type { PlatformVerification } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import {
  machineChecks,
  manualSteps,
  summarize,
  type CheckGroup,
  type CheckState,
  type MachineCheck as Check,
  type ManualStep,
} from './machineChecks';

/** Publishes each company's legal representative, free. */
const BUSINESS_REGISTER = 'https://dangkykinhdoanh.gov.vn';

const STATE: Record<CheckState, { icon: Icon; tone: string; bar: string }> = {
  pass: { icon: CheckCircle, tone: 'text-success', bar: 'bg-success' },
  warn: { icon: WarningCircle, tone: 'text-warning', bar: 'bg-warning' },
  fail: { icon: XCircle, tone: 'text-error', bar: 'bg-error' },
  unknown: { icon: Question, tone: 'text-base-content/45', bar: 'bg-base-content/25' },
};

const GROUPS: CheckGroup[] = ['person', 'company', 'account'];

/**
 * What OctaP's checks found before the System Admin decides, worst first in the summary: each
 * comparison and score with its verdict, then the few things only a person can check, each with
 * the way to it. The evidence itself stays below (`CheckDetails`), where the steps link.
 */
export function MachineCheck({
  item,
  history,
  priorRejections,
}: {
  item: PlatformVerification;
  history?: NonNullable<PlatformVerification['attempt']>[];
  /** On an application: earlier rejected ones with the same CCCD or tax ID. */
  priorRejections?: { matchedBy: string[] }[];
}) {
  const checks = machineChecks(item, { history, priorRejections });
  const summary = summarize(checks);
  const steps = manualSteps(item);
  const clear = summary.verdict === 'clear';
  const HeaderIcon = summary.verdict === 'against' ? ShieldWarning : ShieldCheck;

  return (
    <section
      aria-labelledby="machine-check-title"
      className="overflow-hidden rounded-box border border-base-300 bg-base-100"
    >
      <header
        className={cn(
          'flex flex-wrap items-center gap-4 border-b border-base-300 px-5 py-4',
          summary.verdict === 'against'
            ? 'bg-error/6'
            : summary.verdict === 'look'
              ? 'bg-warning/8'
              : 'bg-success/6',
        )}
      >
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full',
            summary.verdict === 'against'
              ? 'bg-error/15 text-error'
              : summary.verdict === 'look'
                ? 'bg-warning/20 text-warning'
                : 'bg-success/15 text-success',
          )}
        >
          <HeaderIcon size={24} weight="duotone" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="machine-check-title" className="text-base font-semibold">
            {t(`dashboard.verifications.machine.verdict.${summary.verdict}`)}
          </h2>
          <p className="text-sm text-base-content/70">
            {t('dashboard.verifications.machine.counts', {
              total: checks.length,
              pass: summary.pass,
              look: summary.warn + summary.unknown,
              fail: summary.fail,
            })}
          </p>
        </div>
        <ResultBar checks={checks} />
      </header>

      <div className="grid gap-x-8 px-5 pb-2 xl:grid-cols-2">
        {GROUPS.map((group) => {
          const rows = checks.filter((check) => check.group === group);
          if (rows.length === 0) return null;
          return (
            <div key={group} className={cn('pt-4', group === 'account' && 'xl:col-span-2')}>
              <h3 className="text-xs font-semibold tracking-wide text-base-content/55 uppercase">
                {t(`dashboard.verifications.machine.groups.${group}`)}
              </h3>
              <ul
                className={cn(
                  'divide-y divide-base-300/70',
                  group === 'account' && 'xl:grid xl:grid-cols-2 xl:gap-x-8 xl:divide-y-0',
                )}
              >
                {rows.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {steps.length > 0 && (
        <div className="border-t border-base-300 bg-base-200/40 px-5 py-4">
          <h3 className="text-sm font-semibold">
            {clear
              ? t('dashboard.verifications.machine.byHandClear')
              : t('dashboard.verifications.machine.byHand')}
          </h3>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {steps.map((step, index) => (
              <ManualStepItem key={step} step={step} n={index + 1} />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** One segment per check, coloured by its verdict, worst first. */
function ResultBar({ checks }: { checks: Check[] }) {
  const order: CheckState[] = ['fail', 'warn', 'unknown', 'pass'];
  const sorted = [...checks].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  return (
    <div className="flex h-2 w-44 gap-0.5" aria-hidden>
      {sorted.map((check) => (
        <span key={check.id} className={cn('flex-1 rounded-full', STATE[check.state].bar)} />
      ))}
    </div>
  );
}

function CheckRow({ check }: { check: Check }) {
  const { icon: StateIcon, tone } = STATE[check.state];
  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 py-3 sm:grid-cols-[1.25rem_minmax(0,1fr)_auto]">
      <StateIcon size={20} weight="fill" className={cn('mt-0.5', tone)} aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-medium">
          <span className="sr-only">
            {t(`dashboard.verifications.machine.state.${check.state}`)}:{' '}
          </span>
          {t(`dashboard.verifications.machine.checks.${check.title}`)}
        </p>
        <p
          className={cn(
            'text-xs',
            check.state === 'fail'
              ? 'text-error'
              : check.state === 'warn'
                ? 'text-warning'
                : 'text-base-content/60',
          )}
        >
          {t(`dashboard.verifications.machine.found.${check.found}`, check.values ?? {})}
        </p>
      </div>
      <div className="col-start-2 sm:col-start-3">
        {check.score ? (
          <ScoreMeter score={check.score} state={check.state} />
        ) : check.compared ? (
          <Compared compared={check.compared} state={check.state} />
        ) : null}
      </div>
    </li>
  );
}

/** What was typed or kept, over what was read: the one that differs in its verdict's colour. */
function Compared({
  compared,
  state,
}: {
  compared: NonNullable<Check['compared']>;
  state: CheckState;
}) {
  return (
    <dl className="grid max-w-80 grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs sm:text-right">
      <dt className="text-base-content/50">{t('dashboard.verifications.machine.expected')}</dt>
      <dd className="truncate font-medium" title={compared.expected ?? undefined}>
        {compared.expected ?? '–'}
      </dd>
      <dt className="text-base-content/50">{t('dashboard.verifications.machine.read')}</dt>
      <dd
        className={cn(
          'truncate font-medium',
          state === 'fail' && 'text-error',
          state === 'warn' && 'text-warning',
        )}
        title={compared.found ?? undefined}
      >
        {compared.found ?? '–'}
      </dd>
    </dl>
  );
}

/** A 0–1 score on a bar, with a tick where it passes (and where review starts, if it has one). */
function ScoreMeter({ score, state }: { score: NonNullable<Check['score']>; state: CheckState }) {
  const pct = (value: number) => `${Math.max(0, Math.min(1, value)) * 100}%`;
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="relative h-1.5 w-32 rounded-full bg-base-300"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score.value}
        aria-label={t('dashboard.verifications.machine.scoreLabel', {
          pass: score.pass.toFixed(2),
        })}
      >
        <span
          className={cn('absolute inset-y-0 left-0 rounded-full', STATE[state].bar)}
          style={{ width: pct(score.value) }}
        />
        {score.review !== undefined && (
          <span
            className="absolute -inset-y-1 w-px bg-base-content/30"
            style={{ left: pct(score.review) }}
          />
        )}
        <span
          className="absolute -inset-y-1 w-0.5 rounded bg-base-content/70"
          style={{ left: pct(score.pass) }}
        />
      </div>
      <span className="w-20 text-xs tabular-nums">
        <span className="font-semibold">{score.value.toFixed(2)}</span>
        <span className="text-base-content/50"> / {score.pass.toFixed(2)}</span>
      </span>
    </div>
  );
}

const STEP_TARGET: Record<ManualStep, string> = {
  photos: '#evidence-photos',
  certificate: '#evidence-certificate',
  register: BUSINESS_REGISTER,
  letter: '#evidence-letter',
};

function ManualStepItem({ step, n }: { step: ManualStep; n: number }) {
  const external = step === 'register';
  return (
    <li className="flex items-start gap-3 rounded-field border border-base-300 bg-base-100 p-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {t(`dashboard.verifications.machine.steps.${step}.title`)}
        </p>
        <p className="text-xs text-base-content/65">
          {t(`dashboard.verifications.machine.steps.${step}.what`)}
        </p>
        <a
          href={STEP_TARGET[step]}
          className="link link-primary mt-1 inline-flex items-center gap-1 text-xs font-medium"
          {...(external && { target: '_blank', rel: 'noreferrer' })}
        >
          {t(`dashboard.verifications.machine.steps.${step}.go`)}
          {external && <ArrowSquareOut size={12} aria-hidden />}
        </a>
      </div>
    </li>
  );
}

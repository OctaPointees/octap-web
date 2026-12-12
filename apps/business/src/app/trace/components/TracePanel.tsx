import { useState, type ReactNode } from 'react';
import { CheckCircle, Path, WarningCircle } from 'phosphor-react';
import { Button, SidePanel } from '@octap/shared/components';
import { EvidenceStateBadge } from '@octap/shared/evidence';
import { CopyButton } from '@/components/shared/Controls';
import { COPY_FILTER_LABELS } from '@/app/rewards/domain/copies';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  fmtDuration,
  recordState,
  traceSpans,
  traceSummary,
  traceView,
  writeTitle,
  type Trace,
  type TraceResult,
  type TraceSubject,
  type TraceViewStep,
} from '../domain/trace';
import {
  pageLinks,
  STATE_CLASS,
  VERIFY_BADGE,
  VERIFY_STATE_CLASS,
  verifyText,
} from '../domain/steps';
import { StepLink, VerifyDetails, WordBadge } from './TraceParts';
import { TraceWaterfall } from './TraceWaterfall';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

function Step({
  title,
  step,
  badge,
  children,
  last,
  verify,
}: {
  title: string;
  step: TraceViewStep;
  /** Shown beside the title. */
  badge?: ReactNode;
  children?: ReactNode;
  last?: boolean;
  /** A verification, coloured as a guarantee rather than an outcome. */
  verify?: boolean;
}) {
  return (
    <li className="relative flex gap-3 pb-5">
      {!last && <span className="absolute top-4 left-2 h-full w-px bg-base-300" aria-hidden />}
      <span
        className={cn(
          'relative mt-1.5 size-2 shrink-0 rounded-full',
          (verify ? VERIFY_STATE_CLASS : STATE_CLASS)[step.state],
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {title}
          {badge}
        </p>
        {step.absent ? <p className="opacity-70">{step.absent}</p> : children}
        {pageLinks(step).length > 0 && (
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {pageLinks(step).map((link) => (
              <StepLink key={`${link.type}:${link.id}`} link={link} />
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

/** A figure at the top of the trace. */
function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-box border border-base-300 px-3 py-2">
      <p className="text-xs tracking-wide uppercase opacity-60">{label}</p>
      <p className="truncate font-semibold">{children}</p>
    </div>
  );
}

/** The trace: what it follows and how long it took on top, then its steps or its waterfall. */
function Timeline({ trace }: { trace: Trace }) {
  const view = traceView(trace);
  const spans = traceSpans(trace);
  const summary = traceSummary(spans);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const problems = summary?.problems ?? 0;
  const onlyProblems = problemsOnly && problems > 0;
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile label={t('trace.tracePanel.traced')}>
          {trace.subject.type === 'transaction'
            ? t('trace.tracePanel.transaction')
            : t('trace.tracePanel.voucherCopy')}
        </Tile>
        <Tile label={t('trace.tracePanel.started')}>
          {summary
            ? fmtDateTime(new Date(summary.start).toISOString())
            : t('trace.tracePanel.notYet')}
        </Tile>
        <Tile label={t('trace.tracePanel.totalTime')}>
          {summary
            ? summary.open
              ? t('trace.tracePanel.soFar', { time: fmtDuration(summary.durationMs) })
              : fmtDuration(summary.durationMs)
            : t('trace.tracePanel.none')}
        </Tile>
      </div>
      <p
        role="status"
        className={cn(
          'alert alert-soft mb-5 text-sm',
          problems > 0 ? 'alert-error' : view.verified && 'alert-info',
        )}
      >
        {problems > 0 ? (
          <>
            <WarningCircle size={18} weight="fill" aria-hidden />
            {problems === 1
              ? t('trace.tracePanel.s1StepHasAProblem')
              : t('trace.tracePanel.problemsStepsHaveAProblem', {
                  problems: problems,
                })}
          </>
        ) : view.verified ? (
          <>
            <CheckCircle size={18} weight="fill" aria-hidden />
            {t('trace.tracePanel.everyStepIsVerified')}
          </>
        ) : view.writes.length === 0 ? (
          t('trace.tracePanel.nothingHereNeedsVerifying')
        ) : (
          t('trace.tracePanel.notEveryStepIsVerifiedYet')
        )}
      </p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t('trace.tracePanel.timeline')}</h3>
        <span className="flex items-center gap-3">
          {problems > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="toggle toggle-error toggle-sm"
                checked={problemsOnly}
                onChange={(event) => setProblemsOnly(event.target.checked)}
              />
              {t('trace.tracePanel.problemsOnly')}
            </label>
          )}
          <CopyButton value={window.location.href} label={t('trace.tracePanel.copyLink')} />
        </span>
      </div>
      <TraceWaterfall
        trace={trace}
        spans={onlyProblems ? spans.filter((span) => span.state === 'failed') : spans}
      />
      <h3 className="mt-6 mb-4 font-semibold">{t('trace.tracePanel.steps')}</h3>
      <Steps trace={trace} problemsOnly={onlyProblems} />
    </>
  );
}

/** One fact, step by step: what OctaP recorded, each write with its call, then webhooks. */
function Steps({ trace, problemsOnly }: { trace: Trace; problemsOnly: boolean }) {
  const view = traceView(trace);
  const { transaction, voucherCopy } = trace;
  const recorded = recordState(trace);
  const shows = (...steps: TraceViewStep[]) =>
    !problemsOnly || steps.some((step) => step.state === 'failed');
  return (
    <ol aria-label={t('trace.tracePanel.trace')}>
      {shows(view.recorded) && (
        <Step
          title={t('trace.tracePanel.recordedByOctap')}
          step={view.recorded}
          badge={
            recorded === null ? undefined : 'evidence' in recorded ? (
              <EvidenceStateBadge state={recorded.evidence} className="badge-sm" />
            ) : 'word' in recorded ? (
              <WordBadge>{recorded.word}</WordBadge>
            ) : (
              <WordBadge>
                {COPY_FILTER_LABELS[recorded.copy as keyof typeof COPY_FILTER_LABELS] ??
                  recorded.copy}
              </WordBadge>
            )
          }
        >
          {transaction && (
            <p className="opacity-80">
              {writeTitle(transaction.transactionType.toLowerCase())}
              {`: ${countOf(transaction.pointsAmount, 'point')}`}
              {transaction.receiptReference &&
                ` · ${t('trace.tracePanel.orderRef', { ref: transaction.receiptReference })}`}{' '}
              · {fmtDateTime(transaction.createdAt)}
            </p>
          )}
          {voucherCopy && (
            <p className="opacity-80">
              {voucherCopy.voucherTitle} ·{' '}
              <span className="font-mono">{voucherCopy.serialCode}</span> ·{' '}
              {fmtDateTime(voucherCopy.claimedAt)}
            </p>
          )}
        </Step>
      )}
      {view.writes.map((write, index) => {
        const source = trace.ledger[index];
        if (!shows(write.request, write.verify)) return null;
        return (
          <li key={`${write.step}-${index}`} className="list-none">
            <p className="mb-2 ml-6 text-xs font-semibold tracking-wide uppercase opacity-60">
              {writeTitle(write.step)}
            </p>
            <ol>
              <Step
                title={t('trace.tracePanel.theShopsRequest')}
                step={write.request}
                badge={
                  source.request &&
                  (source.request.statusCode < 400 ? (
                    <WordBadge>{t('trace.tracePanel.accepted')}</WordBadge>
                  ) : (
                    <WordBadge tone="error">{t('trace.tracePanel.refused')}</WordBadge>
                  ))
                }
              >
                {source.request && (
                  <p className="opacity-80">
                    <span className="font-mono">
                      {source.request.method} {source.request.path}
                    </span>
                    {t('trace.tracePanel.httpStatuscodeLatencymsMsKeyName', {
                      statusCode: source.request.statusCode,
                      latencyMs: fmtNumber(source.request.latencyMs),
                      name: source.request.credential.name,
                      createdAt: fmtDateTime(source.request.createdAt),
                    })}
                  </p>
                )}
              </Step>
              <Step
                title={t('trace.tracePanel.verification')}
                verify
                step={write.verify}
                badge={
                  VERIFY_BADGE[write.verify.state] && (
                    <EvidenceStateBadge
                      state={VERIFY_BADGE[write.verify.state]!}
                      className="badge-sm"
                    />
                  )
                }
              >
                {verifyText(write.verify.state, source.record) && (
                  <p className="opacity-80">{verifyText(write.verify.state, source.record)}</p>
                )}
                {write.signedBy && (
                  <p className="opacity-80">
                    {write.signedBy === 'customer'
                      ? t('trace.tracePanel.signedByTheCustomer')
                      : t('trace.tracePanel.signedByOctap')}
                  </p>
                )}
                {source.record?.digest && <VerifyDetails digest={source.record.digest} />}
              </Step>
            </ol>
          </li>
        );
      })}
      {shows(view.webhooks) && (
        <Step title={t('trace.tracePanel.webhooks')} step={view.webhooks} last>
          <ul className="opacity-80">
            {trace.deliveries.map((delivery) => (
              <li key={delivery.id}>
                <span className="font-mono">{delivery.eventType}</span> ·{' '}
                {delivery.status === 'DELIVERED'
                  ? t('trace.tracePanel.delivered')
                  : delivery.status === 'DEAD_LETTER'
                    ? t('trace.tracePanel.failed')
                    : t('trace.tracePanel.retrying')}
                {delivery.lastResponseStatus !== null && ` · HTTP ${delivery.lastResponseStatus}`} ·{' '}
                {delivery.attemptCount}{' '}
                {delivery.attemptCount === 1
                  ? t('trace.tracePanel.try')
                  : t('trace.tracePanel.tries')}
              </li>
            ))}
          </ul>
        </Step>
      )}
    </ol>
  );
}

/**
 * One key traced step by step (trust T-W4), over whatever page is open: `?trace=` opens it, and
 * closing it removes only that, so Back and a shared link work.
 */
export function TracePanel({
  open,
  onOpenChange,
  traceKey,
  result,
  error,
  onRetry,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  traceKey: string | null;
  /** Undefined while it is read. */
  result: TraceResult | undefined;
  error?: Error | null;
  onRetry?: () => void;
  /** Follows one of several facts a key matched. */
  onChoose: (subject: TraceSubject) => void;
}) {
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      className="md:max-w-5xl"
      title={
        <span className="flex items-center gap-3">
          <Path size={24} aria-hidden />
          {t('trace.tracePanel.trace')}
        </span>
      }
      description={traceKey ? `“${traceKey}”` : undefined}
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">
            {t('trace.tracePanel.couldntTraceThisKeyMessage', {
              message: error.message,
            })}
          </p>
          {onRetry && (
            <Button className="btn-sm" onClick={onRetry}>
              {t('trace.tracePanel.tryAgain')}
            </Button>
          )}
        </div>
      ) : !result ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">{t('trace.tracePanel.tracing')}</span>
        </div>
      ) : result.status === 'NOT_FOUND' ? (
        <div className="py-5 text-sm">
          <p>{t('trace.tracePanel.nothingInThisOrganizationMatchesIt')}</p>
          <p className="mt-2 opacity-70">{t('trace.tracePanel.pasteAnApiCallsRequestId')}</p>
        </div>
      ) : result.status === 'CHOOSE' ? (
        <div className="py-2 text-sm">
          <p className="mb-3">{t('trace.tracePanel.itMatchesMoreThanOneThing')}</p>
          <ul className="flex flex-col gap-2">
            {result.choices.map((choice) => (
              <li key={`${choice.subject.type}:${choice.subject.id}`}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm h-auto w-full justify-between py-2 text-left font-normal"
                  onClick={() => onChoose(choice.subject)}
                >
                  <span>{choice.summary}</span>
                  <span className="opacity-60">{fmtDateTime(choice.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Timeline trace={result.trace} />
      )}
    </SidePanel>
  );
}

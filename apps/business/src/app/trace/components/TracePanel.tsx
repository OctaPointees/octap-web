import { Path, ArrowLeft } from 'phosphor-react';
import { Button, SidePanel } from '@octap/shared/components';
import { fmtDateTime } from '@/utils/format';
import { traceSpans, type Trace, type TraceResult, type TraceSubject } from '../domain/trace';
import { TraceReceipt } from './TraceReceipt';
import { TraceWaterfall } from './TraceWaterfall';
import { t } from '@octap/shared/i18n';

/** The trace as a receipt, with each step's timing on a time axis below it for whoever needs it. */
function Timeline({ trace }: { trace: Trace }) {
  const spans = traceSpans(trace);
  return (
    <>
      <TraceReceipt trace={trace} />
      {spans.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-semibold">
            {t('trace.tracePanel.timing')}
          </summary>
          <div className="mt-3">
            <TraceWaterfall trace={trace} spans={spans} />
          </div>
        </details>
      )}
    </>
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
  onBack,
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
  /** Back to the trace this one was reached from, when there is one. */
  onBack?: () => void;
}) {
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      className="md:max-w-5xl"
      title={
        <span className="flex items-center gap-3">
          {onBack && (
            <Button
              className="btn-ghost btn-sm btn-square"
              aria-label={t('trace.tracePanel.backToThePreviousTrace')}
              title={t('trace.tracePanel.backToThePreviousTrace')}
              onClick={onBack}
            >
              <ArrowLeft size={18} aria-hidden />
            </Button>
          )}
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

import { useState } from 'react';
import { EvidenceStateBadge } from '@octap/shared/evidence';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  fmtDuration,
  traceStart,
  traceView,
  waterfallAxis,
  writeTitle,
  type Trace,
  type TraceSpan,
} from '../domain/trace';
import {
  pageLinks,
  STATE_CLASS,
  VERIFY_BADGE,
  VERIFY_STATE_CLASS,
  verifyText,
} from '../domain/steps';
import { StepLink, VerifyDetails, WordBadge, WriteTimeline } from './TraceParts';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { countOf } from '@/utils/count';
import { DELIVERY_STATE, MAX_ATTEMPTS } from '@/app/webhooks/domain/webhooks';

/** Each stage on one time axis; a row opens its details below. */
export function TraceWaterfall({ trace, spans }: { trace: Trace; spans: TraceSpan[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const axis = waterfallAxis(spans);
  const chosen = spans.find((span) => span.id === selected) ?? null;
  if (spans.length === 0)
    return <p className="py-5 text-sm opacity-70">{t('trace.traceWaterfall.nothingToShowHere')}</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="text-sm">
        {/* Same columns as the rows, so the breaks line up with the bars. */}
        <div className="grid grid-cols-[11rem_1fr_4.5rem] gap-3 pb-1 text-xs opacity-60">
          <span>{t('trace.traceWaterfall.stage')}</span>
          <span className="relative h-4">
            {axis.breaks.map((gap) => (
              <span
                key={gap.from}
                className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                style={{ left: `${(gap.from + gap.to) / 2}%` }}
              >
                {t('trace.traceWaterfall.waitedWaitedms', {
                  waitedMs: fmtDuration(gap.waitedMs),
                })}
              </span>
            ))}
          </span>
          <span className="text-right">{t('trace.traceWaterfall.took')}</span>
        </div>
        <ol aria-label={t('trace.traceWaterfall.waterfall')} className="flex flex-col">
          {spans.map((span) => {
            const left = axis.at(span.start);
            const width = axis.at(span.end) - left;
            return (
              <li key={span.id}>
                <button
                  type="button"
                  aria-pressed={selected === span.id}
                  onClick={() => setSelected(selected === span.id ? null : span.id)}
                  className={cn(
                    'grid w-full grid-cols-[11rem_1fr_4.5rem] items-center gap-3 rounded-field px-1 py-1.5 text-left hover:bg-base-200',
                    selected === span.id && 'bg-base-200',
                  )}
                >
                  <span className="min-w-0">
                    {span.group && (
                      <span className="block truncate text-xs opacity-60">{span.group}</span>
                    )}
                    <span
                      className={cn(
                        'flex items-center gap-1.5 truncate',
                        span.state === 'failed' && 'font-medium text-error',
                      )}
                    >
                      {span.state === 'failed' && (
                        <span className="size-2 shrink-0 rounded-full bg-error" aria-hidden />
                      )}
                      {span.label}
                    </span>
                  </span>
                  <span className="relative h-5">
                    {axis.breaks.map((gap) => (
                      <span
                        key={gap.from}
                        className="absolute inset-y-0 border-x border-dashed border-base-300 bg-base-200/60"
                        style={{ left: `${gap.from}%`, width: `${gap.to - gap.from}%` }}
                        aria-hidden
                      />
                    ))}
                    <span
                      className={cn(
                        // A moment (a webhook, the record) still shows as a short mark.
                        'absolute inset-y-1 min-w-1.5 rounded-full',
                        (span.kind === 'verify' ? VERIFY_STATE_CLASS : STATE_CLASS)[span.state],
                        span.open && 'animate-pulse',
                      )}
                      style={{ left: `${left}%`, width: `${width}%` }}
                      aria-hidden
                    />
                  </span>
                  <span className="text-right text-xs tabular-nums opacity-70">
                    {span.end > span.start
                      ? `${fmtDuration(span.end - span.start)}${span.open ? '+' : ''}`
                      : t('trace.traceWaterfall.atOnce')}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {chosen ? (
        <SpanDetails trace={trace} span={chosen} />
      ) : (
        <p className="text-xs opacity-60">{t('trace.traceWaterfall.pickARowToSeeIts')}</p>
      )}
    </div>
  );
}

/** What one row stands for, in full. */
function SpanDetails({ trace, span }: { trace: Trace; span: TraceSpan }) {
  const { owner } = useOrganization();
  const view = traceView(trace);
  const write = span.writeIndex === undefined ? null : trace.ledger[span.writeIndex];
  const steps = span.writeIndex === undefined ? null : view.writes[span.writeIndex];
  const step =
    span.kind === 'recorded'
      ? view.recorded
      : span.kind === 'request'
        ? steps?.request
        : span.kind === 'verify'
          ? steps?.verify
          : view.webhooks;
  const delivery = trace.deliveries.find((item) => item.id === span.deliveryId);
  return (
    <section
      className="rounded-box border border-base-300 p-4 text-sm"
      aria-label={t('trace.traceWaterfall.details')}
    >
      <p className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
        {span.group ? `${span.group}: ${span.label}` : span.label}
        {span.kind === 'verify' && VERIFY_BADGE[span.state] && (
          <EvidenceStateBadge state={VERIFY_BADGE[span.state]!} className="badge-sm" />
        )}
        {span.kind === 'request' && write?.request && (
          <WordBadge tone={write.request.statusCode < 400 ? undefined : 'error'}>
            {write.request.statusCode < 400
              ? t('trace.traceWaterfall.accepted')
              : t('trace.traceWaterfall.refused')}
          </WordBadge>
        )}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {span.kind === 'recorded' && trace.transaction && (
          <>
            <dt className="opacity-60">{t('trace.traceWaterfall.what')}</dt>
            <dd>
              {`${writeTitle(trace.transaction.transactionType.toLowerCase())}, ${countOf(trace.transaction.pointsAmount, 'point')}`}
            </dd>
            {trace.transaction.receiptReference && (
              <>
                <dt className="opacity-60">{t('trace.traceWaterfall.order')}</dt>
                <dd>{trace.transaction.receiptReference}</dd>
              </>
            )}
          </>
        )}
        {span.kind === 'recorded' && trace.voucherCopy && (
          <>
            <dt className="opacity-60">{t('trace.traceWaterfall.voucher')}</dt>
            <dd>{trace.voucherCopy.voucherTitle}</dd>
            <dt className="opacity-60">{t('trace.traceWaterfall.serial')}</dt>
            <dd className="font-mono">{trace.voucherCopy.serialCode}</dd>
          </>
        )}
        {span.kind === 'request' && write?.request && (
          <>
            <dt className="opacity-60">{t('trace.traceWaterfall.call')}</dt>
            <dd className="font-mono">
              {write.request.method} {write.request.path}
            </dd>
            <dt className="opacity-60">{t('trace.traceWaterfall.answer')}</dt>
            <dd>HTTP {write.request.statusCode}</dd>
            <dt className="opacity-60">{t('trace.traceWaterfall.latency')}</dt>
            <dd>
              {t('trace.traceWaterfall.latencymsMs', {
                latencyMs: fmtNumber(write.request.latencyMs),
              })}
            </dd>
            <dt className="opacity-60">{t('trace.traceWaterfall.apiKey')}</dt>
            <dd>
              {write.request.credential.name}{' '}
              <code className="text-xs opacity-60">{write.request.credential.keyPrefix}…</code>
            </dd>
          </>
        )}
        {span.kind === 'verify' && (
          <>
            <dt className="opacity-60">{t('trace.traceWaterfall.status')}</dt>
            <dd>{verifyText(span.state, write ?? null)}</dd>
            {steps?.signedBy && (
              <>
                <dt className="opacity-60">{t('trace.traceWaterfall.signedBy')}</dt>
                <dd>
                  {steps.signedBy === 'customer' ? t('trace.traceWaterfall.theCustomer') : 'OctaP'}
                </dd>
              </>
            )}
          </>
        )}
        {delivery && (
          <>
            <dt className="opacity-60">{t('trace.traceWaterfall.status')}</dt>
            <dd>{DELIVERY_STATE[delivery.status].label}</dd>
            {delivery.lastResponseStatus !== null && (
              <>
                <dt className="opacity-60">{t('trace.traceWaterfall.lastAnswer')}</dt>
                <dd>HTTP {delivery.lastResponseStatus}</dd>
              </>
            )}
            <dt className="opacity-60">{t('webhooks.deliveryList.attempts')}</dt>
            <dd>
              {t('webhooks.deliveryList.attemptsOf', {
                n: fmtNumber(delivery.attemptCount),
                max: MAX_ATTEMPTS,
              })}
            </dd>
          </>
        )}
        <dt className="opacity-60">
          {span.kind === 'verify'
            ? t('trace.traceWaterfall.started')
            : t('trace.traceWaterfall.at')}
        </dt>
        <dd>{fmtDateTime(new Date(span.start).toISOString())}</dd>
      </dl>
      {span.kind === 'verify' && write && (
        <WriteTimeline moments={write.timeline} step={write.step} start={traceStart(trace)} />
      )}
      {span.kind === 'verify' && write?.record?.digest && (
        <VerifyDetails digest={write.record.digest} />
      )}
      {step && (
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {pageLinks(step, owner)
            .filter((link) => span.kind !== 'delivery' || link.id === span.deliveryId)
            .map((link) => (
              <StepLink key={`${link.type}:${link.id}`} link={link} />
            ))}
        </p>
      )}
    </section>
  );
}

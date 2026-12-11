import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowSquareOut, Scales, ShieldCheck } from 'phosphor-react';
import { Button, SidePanel } from '@octap/shared/components';
import {
  EVIDENCE_STATES,
  explorerUrl,
  shortId,
  useLedgerNetwork,
  type Evidence,
} from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  historyPath,
  memberPath,
  organizationPath,
  requestLogPath,
  sealedDayPath,
  webhooksPath,
} from '@/app/organization/utils';
import { useTrace } from '@/app/trace/hooks/useTrace';
import { fmtDuration, traceView, type Trace } from '@/app/trace/domain/trace';
import { CopyButton } from '@/components/shared/Controls';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime } from '@/utils/format';
import { t } from '@octap/shared/i18n';

type Mark = 'done' | 'waiting' | 'failed' | 'later';

const MARK_CLASS: Record<Mark, string> = {
  done: 'bg-info text-info-content',
  waiting: 'border border-dashed border-base-content/40 bg-base-100',
  failed: 'bg-error text-error-content',
  later: 'border border-dashed border-base-content/40 bg-base-100',
};

const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** One numbered step: what it answers, when, what it says, and where to go from it. */
function Step({
  number,
  title,
  when,
  mark,
  last,
  children,
  actions,
}: {
  number: number;
  title: string;
  when?: string;
  mark: Mark;
  last?: boolean;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span className="absolute top-8 bottom-0 left-3 w-0.5 bg-base-300" aria-hidden />}
      <span
        className={cn(
          'relative flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
          MARK_CLASS[mark],
        )}
        aria-hidden
      >
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3">
          <span className="flex-1 font-semibold">{title}</span>
          {when && <span className="font-mono text-sm tabular-nums opacity-60">{when}</span>}
        </p>
        <div className="mt-2 text-sm opacity-80">{children}</div>
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}

/** A step's way to the page it names. */
function Go({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="btn btn-sm">
      {children}
    </Link>
  );
}

const after = (from: string, to: string | null | undefined) =>
  to ? `+${fmtDuration(Math.max(0, Date.parse(to) - Date.parse(from)))}` : undefined;

const fact = (evidence: Evidence, label: string) =>
  evidence.receipt.find((item) => item.label === label)?.value;

/** The days are sealed overnight, in UTC: one before today's is in its sealed record. */
const sealedAlready = (at: string) =>
  new Date(at).toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10);

function Body({
  transactionId,
  evidence,
  trace,
}: {
  transactionId: string;
  evidence: Evidence;
  trace: Trace | null;
}) {
  const { slug, owner } = useOrganization();
  const network = useLedgerNetwork();
  const view = trace ? traceView(trace) : null;
  const write = trace?.ledger[0] ?? null;
  const request = write?.request ?? null;
  const record = write?.record ?? null;
  const memberId = trace?.transaction?.organizationEndUserId;
  // The receipt's rows by their label, which the shared evidence words write.
  const memberName = fact(evidence, t('evidence.model.member'));
  const order = fact(evidence, t('evidence.model.order'));
  const purchase = fact(evidence, t('evidence.model.purchase'));
  const extra = fact(evidence, t('evidence.model.extraPoints'));
  const digest = evidence.explorer?.id ?? null;
  const recordedAt = trace?.transaction?.createdAt ?? null;
  const startedAt = request?.createdAt ?? recordedAt;
  const signedBy = view?.writes[0]?.signedBy;
  const proven = evidence.state === 'confirmed';
  const explorer = evidence.explorer ? explorerUrl(network, evidence.explorer) : null;
  const confirmedAt = record?.confirmedAt ?? evidence.at;
  const deliveredAt = trace?.deliveries[0]?.createdAt;
  const sealDay = confirmedAt ?? recordedAt;

  return (
    <div className="flex flex-col gap-6 pb-4">
      <header
        aria-live="polite"
        className="receipt-edge -mx-6 -mt-3 flex flex-col gap-3 bg-linear-to-t from-primary/5 to-transparent px-6 pt-5 pb-8"
      >
        <p className="text-sm opacity-70">
          {evidence.subject}
          {order && `, ${t('trace.tracePanel.orderRef', { ref: order })}`}
        </p>
        {evidence.figure && (
          <p className="flex items-baseline gap-3">
            <span
              className={cn(
                'text-4xl leading-none font-bold tracking-tight tabular-nums',
                evidence.state === 'failed' && 'line-through opacity-50',
              )}
            >
              {evidence.figure.value}
            </span>
            <span className="text-base font-semibold">{evidence.figure.unit}</span>
          </p>
        )}
        <p
          className={cn(
            'inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold',
            proven
              ? 'border-info/60 text-info'
              : evidence.state === 'failed'
                ? 'border-error/60 text-error'
                : 'border-base-300 opacity-80',
          )}
        >
          <ShieldCheck size={16} aria-hidden />
          {EVIDENCE_STATES[evidence.state].label}
          {proven &&
            signedBy &&
            (signedBy === 'customer'
              ? t('evidence.transactionProof.signedByCustomer')
              : t('evidence.transactionProof.signedByOctap'))}
        </p>
        <dl className="grid grid-cols-[6rem_1fr] gap-y-1.5">
          {memberName && (
            <>
              <dt className="opacity-60">{t('evidence.transactionProof.member')}</dt>
              <dd className="font-medium">{memberName}</dd>
            </>
          )}
          {purchase && (
            <>
              <dt className="opacity-60">{t('evidence.transactionProof.purchase')}</dt>
              <dd className="font-medium">{purchase}</dd>
            </>
          )}
          {extra && (
            <>
              <dt className="opacity-60">{t('evidence.model.extraPoints')}</dt>
              <dd className="font-medium">{extra}</dd>
            </>
          )}
          {recordedAt && (
            <>
              <dt className="opacity-60">{t('evidence.transactionProof.at')}</dt>
              <dd className="font-mono tabular-nums">{fmtDateTime(recordedAt)}</dd>
            </>
          )}
        </dl>
      </header>

      <ol aria-label={t('evidence.transactionProof.howItHappened')}>
        <Step
          number={1}
          title={t('evidence.transactionProof.whoAsked')}
          when={startedAt ? clock.format(new Date(startedAt)) : undefined}
          mark={request && request.statusCode >= 400 ? 'failed' : 'done'}
          actions={
            request && (
              <>
                <Go
                  to={`${organizationPath(slug, 'request-log')}?request=${encodeURIComponent(request.requestId)}`}
                >
                  {t('evidence.transactionProof.viewCall')}
                </Go>
                <Go to={requestLogPath(slug, { credentialId: request.credential.id })}>
                  {t('evidence.transactionProof.thisKeysCalls')}
                </Go>
              </>
            )
          }
        >
          {request ? (
            <>
              {t('evidence.transactionProof.yourShopWithKey')}{' '}
              <code className="font-mono font-semibold">{request.credential.name}</code>,{' '}
              <span className="font-mono">
                {request.method} {request.path}
              </span>
              {t('evidence.transactionProof.http')} {request.statusCode},{' '}
              {fmtDuration(request.latencyMs)}
            </>
          ) : (
            (view?.writes[0]?.request.absent ?? t('evidence.transactionProof.noApiCallIsLinkedTo'))
          )}
        </Step>

        <Step
          number={2}
          title={t('evidence.transactionProof.whatWasRecorded')}
          when={startedAt && recordedAt ? after(startedAt, recordedAt) : undefined}
          mark={view?.recorded.state === 'failed' ? 'failed' : 'done'}
          actions={
            memberId && (
              <>
                <Go to={memberPath(slug, memberId)}>{t('evidence.transactionProof.member')}</Go>
                {owner && (
                  <Go to={historyPath(slug, 'member', memberId)}>
                    {t('evidence.transactionProof.whoDidWhatAudit')}
                  </Go>
                )}
              </>
            )
          }
        >
          {evidence.figure
            ? `${
                memberName
                  ? t('evidence.transactionProof.figureForMember', {
                      figure: `${evidence.figure.value} ${evidence.figure.unit}`,
                      member: memberName,
                    })
                  : `${evidence.figure.value} ${evidence.figure.unit}`
              }, `
            : `${evidence.happened}, `}
          <code className="font-mono" title={transactionId}>
            {shortId(transactionId)}
          </code>
        </Step>

        <Step
          number={3}
          title={t('evidence.transactionProof.isItProven')}
          when={proven && startedAt ? after(startedAt, confirmedAt) : undefined}
          mark={proven ? 'done' : evidence.state === 'failed' ? 'failed' : 'waiting'}
          actions={
            explorer && (
              <a
                href={explorer}
                target="_blank"
                rel="noreferrer noopener"
                className="btn btn-sm btn-outline btn-primary"
              >
                {t('evidence.transactionProof.checkItYourself')}{' '}
                <ArrowSquareOut size={14} aria-hidden />
              </a>
            )
          }
        >
          {proven
            ? signedBy === 'customer'
              ? t('evidence.transactionProof.verifiedSignedByCustomer')
              : signedBy
                ? t('evidence.transactionProof.verifiedSignedByOctap')
                : t('evidence.transactionProof.verifiedNoOneCanChange')
            : evidence.proves}
          {digest && (
            // For an auditor: the record's own ID on Sui, to look up or quote.
            <span className="mt-2 flex items-center gap-2 text-xs">
              <span className="opacity-70">{t('evidence.transactionProof.suiTransaction')}</span>
              <code className="font-mono" title={digest}>
                {shortId(digest)}
              </code>
              <CopyButton value={digest} label={t('evidence.transactionProof.copy')} />
              {network && (
                <span className="opacity-60">
                  {t('evidence.transactionProof.onSuiNetwork', {
                    network: network,
                  })}
                </span>
              )}
            </span>
          )}
        </Step>

        <Step
          number={4}
          title={t('evidence.transactionProof.whoWasTold')}
          when={startedAt && deliveredAt ? after(startedAt, deliveredAt) : undefined}
          mark={
            view?.webhooks.state === 'failed'
              ? 'failed'
              : view?.webhooks.state === 'done'
                ? 'done'
                : 'waiting'
          }
          actions={trace?.deliveries.map((delivery, index) => (
            <Go key={delivery.id} to={webhooksPath(slug, { delivery: delivery.id })}>
              {trace.deliveries.length > 1
                ? t('evidence.transactionProof.deliveryValue', {
                    value: index + 1,
                  })
                : t('evidence.transactionProof.delivery')}
            </Go>
          ))}
        >
          {trace && trace.deliveries.length > 0 ? (
            <ul>
              {trace.deliveries.map((delivery) => (
                <li key={delivery.id}>
                  {t('evidence.transactionProof.yourServerGot')}{' '}
                  <code className="font-mono">{delivery.eventType}</code>:{' '}
                  {delivery.status === 'DELIVERED'
                    ? t('evidence.transactionProof.delivered')
                    : delivery.status === 'DEAD_LETTER'
                      ? t('evidence.transactionProof.notDelivered')
                      : t('evidence.transactionProof.stillTrying')}
                  ,{' '}
                  {t('evidence.transactionProof.attemptCount', {
                    count: delivery.attemptCount,
                    n: delivery.attemptCount,
                  })}
                </li>
              ))}
            </ul>
          ) : (
            (view?.webhooks.absent ?? t('evidence.transactionProof.noWebhookWasSentForThis'))
          )}
        </Step>

        <Step
          number={5}
          title={t('evidence.transactionProof.keptForYourAuditor')}
          when={sealDay && !sealedAlready(sealDay) ? 'tonight' : undefined}
          mark={sealDay && sealedAlready(sealDay) ? 'done' : 'later'}
          last
          actions={
            owner &&
            sealDay && (
              <Go to={sealedDayPath(slug, sealDay)}>
                {t('evidence.transactionProof.sealedRecords')}
              </Go>
            )
          }
        >
          {sealDay
            ? sealedAlready(sealDay)
              ? t('evidence.transactionProof.inTheSealedRecordOfSealday', {
                  sealDay: fmtDate(sealDay),
                })
              : t('evidence.transactionProof.goesIntoTheSealedRecordOf', {
                  sealDay: fmtDate(sealDay),
                })
            : t('evidence.transactionProof.goesIntoASealedRecordOnce')}
        </Step>
      </ol>
    </div>
  );
}

/**
 * A transaction's proof, told as five questions: who asked, what was recorded, whether it is
 * proven, who was told and where it is kept. The proof gives the state and the figure, the trace
 * gives the call, the record and the webhooks.
 */
export function TransactionProof({
  open,
  onOpenChange,
  transactionId,
  evidence,
  loading,
  error,
  onRetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactionId: string;
  evidence: Evidence | null | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const traced = useTrace(open ? transactionId : null);
  const trace = traced.data?.status === 'FOUND' ? traced.data.trace : null;
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      className="md:max-w-2xl"
      title={
        <span className="flex items-center gap-3">
          <Scales size={24} aria-hidden />
          {t('evidence.transactionProof.proofOfPoints')}
        </span>
      }
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">
            {t('evidence.transactionProof.couldntVerifyJustNowMessage', {
              message: error.message,
            })}
          </p>
          <Button className="btn-sm" onClick={onRetry}>
            {t('evidence.transactionProof.tryAgain')}
          </Button>
        </div>
      ) : loading || evidence === undefined || traced.isPending ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">{t('evidence.transactionProof.verifying')}</span>
        </div>
      ) : evidence === null ? (
        <p className="py-5 text-sm opacity-70">
          {t('evidence.transactionProof.nothingToVerifyForThisOne')}
        </p>
      ) : (
        <Body transactionId={transactionId} evidence={evidence} trace={trace} />
      )}
    </SidePanel>
  );
}

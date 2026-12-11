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
  const memberName = fact(evidence, 'Member');
  const order = fact(evidence, 'Order');
  const purchase = fact(evidence, 'Purchase');
  const extra = fact(evidence, 'Extra points');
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
          {order && `, order ${order}`}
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
            `, signed by ${signedBy === 'customer' ? 'the customer' : 'OctaP'}`}
        </p>
        <dl className="grid grid-cols-[6rem_1fr] gap-y-1.5">
          {memberName && (
            <>
              <dt className="opacity-60">Member</dt>
              <dd className="font-medium">{memberName}</dd>
            </>
          )}
          {purchase && (
            <>
              <dt className="opacity-60">Purchase</dt>
              <dd className="font-medium">{purchase}</dd>
            </>
          )}
          {extra && (
            <>
              <dt className="opacity-60">Extra points</dt>
              <dd className="font-medium">{extra}</dd>
            </>
          )}
          {recordedAt && (
            <>
              <dt className="opacity-60">At</dt>
              <dd className="font-mono tabular-nums">{fmtDateTime(recordedAt)}</dd>
            </>
          )}
        </dl>
      </header>

      <ol aria-label="How it happened">
        <Step
          number={1}
          title="Who asked"
          when={startedAt ? clock.format(new Date(startedAt)) : undefined}
          mark={request && request.statusCode >= 400 ? 'failed' : 'done'}
          actions={
            request && (
              <>
                <Go
                  to={`${organizationPath(slug, 'request-log')}?request=${encodeURIComponent(request.requestId)}`}
                >
                  View call
                </Go>
                <Go to={requestLogPath(slug, { credentialId: request.credential.id })}>
                  This key&apos;s calls
                </Go>
              </>
            )
          }
        >
          {request ? (
            <>
              Your shop, with key{' '}
              <code className="font-mono font-semibold">{request.credential.name}</code>,{' '}
              <span className="font-mono">
                {request.method} {request.path}
              </span>
              , HTTP {request.statusCode}, {fmtDuration(request.latencyMs)}
            </>
          ) : (
            (view?.writes[0]?.request.absent ?? 'No API call is linked to this.')
          )}
        </Step>

        <Step
          number={2}
          title="What was recorded"
          when={startedAt && recordedAt ? after(startedAt, recordedAt) : undefined}
          mark={view?.recorded.state === 'failed' ? 'failed' : 'done'}
          actions={
            memberId && (
              <>
                <Go to={memberPath(slug, memberId)}>Member</Go>
                {owner && <Go to={historyPath(slug, 'member', memberId)}>Who did what (audit)</Go>}
              </>
            )
          }
        >
          {evidence.figure
            ? `${evidence.figure.value} ${evidence.figure.unit}${memberName ? ` for ${memberName}` : ''}, `
            : `${evidence.happened}, `}
          <code className="font-mono" title={transactionId}>
            {shortId(transactionId)}
          </code>
        </Step>

        <Step
          number={3}
          title="Is it proven"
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
                Check it yourself <ArrowSquareOut size={14} aria-hidden />
              </a>
            )
          }
        >
          {proven
            ? `Verified.${signedBy ? ` Signed by ${signedBy === 'customer' ? 'the customer' : 'OctaP'}.` : ''} No one can change it now.`
            : evidence.proves}
          {digest && (
            // For an auditor: the record's own ID on Sui, to look up or quote.
            <span className="mt-2 flex items-center gap-2 text-xs">
              <span className="opacity-70">Sui transaction</span>
              <code className="font-mono" title={digest}>
                {shortId(digest)}
              </code>
              <CopyButton value={digest} label="Copy" />
              {network && <span className="opacity-60">on Sui {network}</span>}
            </span>
          )}
        </Step>

        <Step
          number={4}
          title="Who was told"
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
              {trace.deliveries.length > 1 ? `Delivery ${index + 1}` : 'Delivery'}
            </Go>
          ))}
        >
          {trace && trace.deliveries.length > 0 ? (
            <ul>
              {trace.deliveries.map((delivery) => (
                <li key={delivery.id}>
                  Your server got <code className="font-mono">{delivery.eventType}</code>:{' '}
                  {delivery.status === 'DELIVERED'
                    ? 'delivered'
                    : delivery.status === 'DEAD_LETTER'
                      ? 'not delivered'
                      : 'still trying'}
                  , {delivery.attemptCount} {delivery.attemptCount === 1 ? 'attempt' : 'attempts'}
                </li>
              ))}
            </ul>
          ) : (
            (view?.webhooks.absent ?? 'No webhook was sent for this.')
          )}
        </Step>

        <Step
          number={5}
          title="Kept for your auditor"
          when={sealDay && !sealedAlready(sealDay) ? 'tonight' : undefined}
          mark={sealDay && sealedAlready(sealDay) ? 'done' : 'later'}
          last
          actions={owner && sealDay && <Go to={sealedDayPath(slug, sealDay)}>Sealed records</Go>}
        >
          {sealDay
            ? sealedAlready(sealDay)
              ? `In the sealed record of ${fmtDate(sealDay)}.`
              : `Goes into the sealed record of ${fmtDate(sealDay)}.`
            : 'Goes into a sealed record once it is verified.'}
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
          Proof of points
        </span>
      }
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">Couldn&apos;t verify just now. {error.message}</p>
          <Button className="btn-sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : loading || evidence === undefined || traced.isPending ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">Verifying…</span>
        </div>
      ) : evidence === null ? (
        <p className="py-5 text-sm opacity-70">Nothing to verify for this one.</p>
      ) : (
        <Body transactionId={transactionId} evidence={evidence} trace={trace} />
      )}
    </SidePanel>
  );
}

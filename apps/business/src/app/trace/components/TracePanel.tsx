import type { ReactNode } from 'react';
import { ArrowSquareOut, CheckCircle, Path } from 'phosphor-react';
import { Link } from 'react-router';
import { Button, SidePanel } from '@octap/shared/components';
import { explorerUrl, useLedgerNetwork } from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  memberPath,
  organizationPath,
  requestLogPath,
  transactionsPath,
  voucherPath,
  webhooksPath,
} from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  traceView,
  type StepState,
  type Trace,
  type TraceLink,
  type TraceResult,
  type TraceStep,
  type TraceSubject,
} from '../domain/trace';

const STATE_CLASS: Record<StepState, string> = {
  done: 'bg-success',
  pending: 'bg-warning',
  failed: 'bg-error',
  absent: 'bg-base-300',
};

const CHAIN_LABEL: Record<StepState, string> = {
  done: 'Confirmed on Sui',
  pending: 'Not confirmed on Sui yet',
  failed: 'Failed on Sui',
  absent: 'Not written to Sui',
};

/** Words for a chain write's step, as Core names them. */
const WRITE_LABEL: Record<string, string> = {
  earn: 'Earn',
  redeem: 'Redeem',
  reversal: 'Reversal',
  transfer: 'Transfer',
  expiry: 'Expiry',
  adjustment: 'Adjustment',
  claim: 'Claim',
  grant: 'Grant',
  use: 'Use',
  refund: 'Refund',
};

const writeLabel = (step: string) =>
  WRITE_LABEL[step] ?? `${step.charAt(0).toUpperCase()}${step.slice(1)}`;

/** A step's link, as a link to its screen: Suiscan opens in a new tab. */
function StepLink({ link, label }: { link: TraceLink; label?: string }) {
  const { slug } = useOrganization();
  const network = useLedgerNetwork();
  if (link.type === 'suiTransaction') {
    const href = explorerUrl(network, {
      label: 'Sui transaction',
      kind: 'transaction',
      id: link.id,
    });
    if (!href) return <span className="font-mono text-xs">{link.id}</span>;
    return (
      <a
        className="link inline-flex items-center gap-1"
        href={href}
        target="_blank"
        rel="noreferrer"
      >
        View on Suiscan <ArrowSquareOut size={12} aria-hidden />
      </a>
    );
  }
  const [to, text] = (
    {
      request: [
        `${organizationPath(slug, 'request-log')}?request=${encodeURIComponent(link.id)}`,
        'Open the call',
      ],
      apiKey: [requestLogPath(slug, { credentialId: link.id }), 'Calls with this key'],
      member: [memberPath(slug, link.id), 'Member'],
      memberTransactions: [transactionsPath(slug, { member: link.id }), "Member's transactions"],
      voucherCopies: [voucherPath(slug, link.id, 'copies'), 'Voucher copies'],
      delivery: [webhooksPath(slug, { delivery: link.id }), 'Open the delivery'],
    } satisfies Record<Exclude<TraceLink['type'], 'suiTransaction'>, [string, string]>
  )[link.type];
  return (
    <Link className="link" to={to}>
      {label ?? text}
    </Link>
  );
}

function Step({
  title,
  step,
  state,
  children,
  last,
}: {
  title: string;
  step: TraceStep;
  /** Shown beside the title. */
  state?: string;
  children?: ReactNode;
  last?: boolean;
}) {
  return (
    <li className="relative flex gap-3 pb-5">
      {!last && <span className="absolute top-4 left-[5px] h-full w-px bg-base-300" aria-hidden />}
      <span
        className={cn('relative mt-1.5 size-[11px] shrink-0 rounded-full', STATE_CLASS[step.state])}
        aria-hidden
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">
          {title}
          {state && <span className="ml-2 font-normal opacity-70">{state}</span>}
        </p>
        {step.absent ? <p className="opacity-70">{step.absent}</p> : children}
        {step.links.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {step.links.map((link) => (
              <StepLink key={`${link.type}:${link.id}`} link={link} />
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

/** The chain of one fact: what OctaP recorded, each write with its call, then webhooks. */
function Timeline({ trace }: { trace: Trace }) {
  const view = traceView(trace);
  const { transaction, voucherCopy } = trace;
  return (
    <>
      <p
        role="status"
        className={cn(
          'alert alert-soft mb-5 text-sm',
          view.onChain ? 'alert-success' : 'alert-warning',
        )}
      >
        {view.onChain ? (
          <>
            <CheckCircle size={18} weight="fill" aria-hidden />
            Every write is confirmed on Sui.
          </>
        ) : view.writes.length === 0 ? (
          'Nothing about this was written to Sui.'
        ) : (
          'Not every write is confirmed on Sui yet. Each step below says where it stands.'
        )}
      </p>
      <ol aria-label="Trace">
        <Step
          title="Recorded by OctaP"
          step={view.recorded}
          state={transaction?.status ?? voucherCopy?.status}
        >
          {transaction && (
            <p className="opacity-80">
              {writeLabel(transaction.transactionType.toLowerCase())}
              {transaction.pointsAmount !== null &&
                ` ${fmtNumber(transaction.pointsAmount)} points`}
              {transaction.receiptReference && ` · order ${transaction.receiptReference}`} ·{' '}
              {fmtDateTime(transaction.createdAt)}
            </p>
          )}
          {voucherCopy && (
            <p className="opacity-80">
              Voucher <span className="font-mono">{voucherCopy.serialCode}</span> for{' '}
              {voucherCopy.member.displayName ?? voucherCopy.member.externalMemberId ?? 'a member'}{' '}
              · {fmtDateTime(voucherCopy.claimedAt)}
            </p>
          )}
        </Step>
        {view.writes.map((write, index) => {
          const source = trace.ledger[index];
          return (
            <li key={`${write.step}-${index}`} className="list-none">
              <ol>
                <Step
                  title={`${writeLabel(write.step)}: API call`}
                  step={write.request}
                  state={source.request ? String(source.request.statusCode) : undefined}
                >
                  {source.request && (
                    <p className="opacity-80">
                      <span className="font-mono">
                        {source.request.method} {source.request.path}
                      </span>{' '}
                      · {fmtNumber(source.request.latencyMs)} ms · key “
                      {source.request.credential.name}” · {fmtDateTime(source.request.createdAt)}
                    </p>
                  )}
                </Step>
                <Step
                  title={`${writeLabel(write.step)}: on Sui`}
                  step={write.chain}
                  state={CHAIN_LABEL[write.chain.state]}
                >
                  {source.record?.confirmedAt && (
                    <p className="opacity-80">Confirmed {fmtDateTime(source.record.confirmedAt)}</p>
                  )}
                </Step>
              </ol>
            </li>
          );
        })}
        <Step title="Webhooks" step={view.webhooks} last>
          <ul className="opacity-80">
            {trace.deliveries.map((delivery) => (
              <li key={delivery.id}>
                <span className="font-mono">{delivery.eventType}</span> ·{' '}
                {delivery.status === 'DELIVERED'
                  ? 'Delivered'
                  : delivery.status === 'DEAD_LETTER'
                    ? 'Failed'
                    : 'Retrying'}
                {delivery.lastResponseStatus !== null && ` · HTTP ${delivery.lastResponseStatus}`} ·{' '}
                {delivery.attemptCount} {delivery.attemptCount === 1 ? 'try' : 'tries'}
              </li>
            ))}
          </ul>
        </Step>
      </ol>
    </>
  );
}

/**
 * One key followed to the chain (trust T-W4), over whatever page is open: `?trace=` opens it, and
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
      className="md:max-w-xl"
      title={
        <span className="flex items-center gap-3">
          <Path size={24} aria-hidden />
          Trace
        </span>
      }
      description={traceKey ? `“${traceKey}”` : undefined}
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 py-5 text-sm">
          <p className="text-error">Couldn&apos;t follow this key. {error.message}</p>
          {onRetry && (
            <Button className="btn-sm" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      ) : !result ? (
        <div
          role="status"
          className="flex min-h-64 flex-col items-center justify-center gap-2 text-sm"
        >
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden />
          <span className="opacity-70">Following it to the chain</span>
        </div>
      ) : result.status === 'NOT_FOUND' ? (
        <div className="py-5 text-sm">
          <p>Nothing in this organization matches it.</p>
          <p className="mt-2 opacity-70">
            Paste an API call&apos;s request ID, a transaction ID, a voucher serial, a Sui digest or
            an order reference.
          </p>
        </div>
      ) : result.status === 'CHOOSE' ? (
        <div className="py-2 text-sm">
          <p className="mb-3">It matches more than one thing. Pick the one to follow:</p>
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

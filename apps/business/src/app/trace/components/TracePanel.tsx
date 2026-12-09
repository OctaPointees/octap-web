import type { ReactNode } from 'react';
import { ArrowSquareOut, CheckCircle, Path } from 'phosphor-react';
import { Link } from 'react-router';
import { Button, SidePanel } from '@octap/shared/components';
import { EvidenceStateBadge, explorerUrl, useLedgerNetwork } from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  memberPath,
  organizationPath,
  requestLogPath,
  transactionsPath,
  voucherPath,
  webhooksPath,
} from '@/app/organization/utils';
import { COPY_FILTER_LABELS } from '@/app/rewards/domain/copies';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  recordState,
  traceView,
  writeTitle,
  type StepState,
  type Trace,
  type TraceLedgerRecord,
  type TraceLink,
  type TraceResult,
  type TraceSubject,
  type TraceViewStep,
} from '../domain/trace';

const STATE_CLASS: Record<StepState, string> = {
  done: 'bg-success',
  pending: 'bg-warning',
  failed: 'bg-error',
  absent: 'bg-base-300',
};

/** A write's verification as the console's shared badge; nothing when there is nothing to verify. */
const VERIFY_BADGE: Record<StepState, 'confirmed' | 'pending' | 'failed' | null> = {
  done: 'confirmed',
  pending: 'pending',
  failed: 'failed',
  absent: null,
};

/** A plain status that is not a verification: a copy's state, a reversal, a call's answer. */
function WordBadge({ children, tone }: { children: ReactNode; tone?: 'error' }) {
  return (
    <span
      className={cn(
        'badge badge-soft badge-sm whitespace-nowrap',
        tone === 'error' ? 'badge-error' : 'badge-ghost',
      )}
    >
      {children}
    </span>
  );
}

/**
 * Where a person checks a write themselves: its id and the explorer link, the only place the trace
 * names Sui.
 */
function VerifyDetails({ digest }: { digest: string }) {
  const network = useLedgerNetwork();
  const href = explorerUrl(network, { label: 'Sui transaction', kind: 'transaction', id: digest });
  return (
    <details className="mt-1">
      <summary className="cursor-pointer opacity-70">Details</summary>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="opacity-60">Sui transaction</dt>
        <dd className="font-mono break-all">{digest}</dd>
      </dl>
      {href && (
        <a
          className="link mt-1 inline-flex items-center gap-1"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          View on Sui explorer <ArrowSquareOut size={12} aria-hidden />
        </a>
      )}
    </details>
  );
}

/** A step's link, as a link to its screen. */
function StepLink({
  link,
  label,
}: {
  link: Exclude<TraceLink, { type: 'suiTransaction' }>;
  label?: string;
}) {
  const { slug } = useOrganization();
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
  badge,
  children,
  last,
}: {
  title: string;
  step: TraceViewStep;
  /** Shown beside the title. */
  badge?: ReactNode;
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

/** The console's own pages a step links to; the explorer link lives in the step's details. */
const pageLinks = (step: TraceViewStep) =>
  step.links.filter(
    (link): link is Exclude<TraceLink, { type: 'suiTransaction' }> =>
      link.type !== 'suiTransaction',
  );

/** What a write's verification says, in the vocabulary of the rest of the console. */
function verifyText(state: StepState, record: TraceLedgerRecord | null): string | null {
  if (state === 'done')
    return record?.confirmedAt ? `Verified on ${fmtDateTime(record.confirmedAt)}.` : 'Verified.';
  if (state === 'pending') return 'Not verified yet. This updates by itself.';
  if (state === 'failed') return 'It was not recorded. Nothing changed for the member.';
  return null;
}

/** One fact, step by step: what OctaP recorded, each write with its call, then webhooks. */
function Timeline({ trace }: { trace: Trace }) {
  const view = traceView(trace);
  const { transaction, voucherCopy } = trace;
  const recorded = recordState(trace);
  return (
    <>
      <p
        role="status"
        className={cn(
          'alert alert-soft mb-5 text-sm',
          view.verified ? 'alert-success' : 'alert-warning',
        )}
      >
        {view.verified ? (
          <>
            <CheckCircle size={18} weight="fill" aria-hidden />
            Every step is verified.
          </>
        ) : view.writes.length === 0 ? (
          'Nothing here needs verifying.'
        ) : (
          'Not every step is verified yet. Each step below says where it stands.'
        )}
      </p>
      <ol aria-label="Trace">
        <Step
          title="Recorded by OctaP"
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
              {`: ${fmtNumber(transaction.pointsAmount)} points`}
              {transaction.receiptReference && ` · order ${transaction.receiptReference}`} ·{' '}
              {fmtDateTime(transaction.createdAt)}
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
        {view.writes.map((write, index) => {
          const source = trace.ledger[index];
          return (
            <li key={`${write.step}-${index}`} className="list-none">
              <p className="mb-2 ml-[23px] text-xs font-semibold tracking-wide uppercase opacity-60">
                {writeTitle(write.step)}
              </p>
              <ol>
                <Step
                  title="The shop's request"
                  step={write.request}
                  badge={
                    source.request &&
                    (source.request.statusCode < 400 ? (
                      <WordBadge>Accepted</WordBadge>
                    ) : (
                      <WordBadge tone="error">Refused</WordBadge>
                    ))
                  }
                >
                  {source.request && (
                    <p className="opacity-80">
                      <span className="font-mono">
                        {source.request.method} {source.request.path}
                      </span>{' '}
                      · HTTP {source.request.statusCode} · {fmtNumber(source.request.latencyMs)} ms
                      · key “{source.request.credential.name}” ·{' '}
                      {fmtDateTime(source.request.createdAt)}
                    </p>
                  )}
                </Step>
                <Step
                  title="Verification"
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
                        ? 'Signed by the customer.'
                        : 'Signed by OctaP.'}
                    </p>
                  )}
                  {source.record?.digest && <VerifyDetails digest={source.record.digest} />}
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
      className="md:max-w-3xl"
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
          <p className="text-error">Couldn&apos;t trace this key. {error.message}</p>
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
          <span className="opacity-70">Tracing…</span>
        </div>
      ) : result.status === 'NOT_FOUND' ? (
        <div className="py-5 text-sm">
          <p>Nothing in this organization matches it.</p>
          <p className="mt-2 opacity-70">
            Paste an API call&apos;s request ID, a transaction ID, a voucher serial or an order
            number.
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

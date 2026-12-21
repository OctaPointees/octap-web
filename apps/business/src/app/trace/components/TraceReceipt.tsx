import type { ComponentType, ReactNode } from 'react';
import { Archive, BellRinging, ChatCircleText, Receipt as ReceiptIcon } from 'phosphor-react';
import { Link } from 'react-router';
import { EvidenceStateBadge, SealCheck } from '@octap/shared/evidence';
import { CopyButton } from '@/components/shared/Controls';
import { COPY_FILTER_LABELS } from '@/app/rewards/domain/copies';
import { useMember } from '@/app/members/hooks/useMembers';
import { useEvidence } from '@/app/evidence/useEvidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath } from '@/app/organization/utils';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import {
  receiptHead,
  receiptSeal,
  recordState,
  stepClock,
  traceStart,
  traceView,
  writeTitle,
  type StepState,
  type Trace,
  type TraceViewStep,
} from '../domain/trace';
import { pageLinks, VERIFY_BADGE, verifyText, waitingLabel } from '../domain/steps';
import { StepLink, VerifyDetails, WordBadge, WriteTimeline } from './TraceParts';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';
import { DELIVERY_STATE, MAX_ATTEMPTS } from '@/app/webhooks/domain/webhooks';
import { ReverseButton } from '@/app/transactions/components/ReverseButton';

type NodeIcon = ComponentType<{ size?: number; weight?: 'bold' | 'fill'; 'aria-hidden'?: boolean }>;

/** A node's look by its step's state: filled once done, dashed while there is nothing to show. */
const NODE_CLASS: Record<StepState, string> = {
  done: 'bg-secondary text-secondary-content',
  pending: 'bg-warning text-warning-content',
  failed: 'bg-error text-error-content',
  absent: 'border-2 border-dashed border-base-content/30 text-base-content/50',
};

/**
 * One step of the receipt: a 24px node on a 2px line, the owner's question as its title with the
 * time right-aligned, what it found on a quiet second line, and where to go next as ghost buttons.
 */
function ReceiptStep({
  icon: Icon,
  title,
  time,
  step,
  badge,
  children,
  last,
}: {
  icon: NodeIcon;
  title: string;
  time?: string | null;
  step: TraceViewStep;
  badge?: ReactNode;
  children?: ReactNode;
  last?: boolean;
}) {
  const { owner } = useOrganization();
  // Sealed records are the Owner's: a Business Developer reads the day in words, without a lock page.
  const links = pageLinks(step, owner);
  return (
    <li className="relative pb-5 pl-10">
      {!last && (
        <span className="absolute top-6 bottom-0 left-[11px] w-0.5 bg-base-300" aria-hidden />
      )}
      <span
        className={cn(
          'absolute top-0 left-0 grid size-6 place-items-center rounded-full',
          NODE_CLASS[step.state],
        )}
        aria-hidden
      >
        <Icon size={14} weight="bold" aria-hidden />
      </span>
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {badge}
        </p>
        {time && (
          <time className="shrink-0 font-mono text-xs whitespace-nowrap opacity-60">{time}</time>
        )}
      </div>
      <div className="text-sm opacity-70">
        {step.absent ? <p>{step.absent}</p> : (children ?? (step.note && <p>{step.note}</p>))}
      </div>
      {links.length > 0 && (
        <p className="mt-1.5 flex flex-wrap gap-1.5">
          {links.map((link) => (
            <StepLink key={`${link.type}:${link.id}`} link={link} />
          ))}
        </p>
      )}
    </li>
  );
}

/** The receipt's head: what happened and how much, the seal, the member, the purchase and when. */
function Head({ trace }: { trace: Trace }) {
  const { slug } = useOrganization();
  // The member's page comes back to this trace.
  const cameFrom = useCameFrom();
  const head = receiptHead(trace);
  const seal = receiptSeal(trace);
  const member = useMember(head?.memberId ?? null).data;
  // The purchase and any extra points, as the transaction's proof words them (one read for both).
  const proof = useEvidence(
    trace.transaction ? { kind: 'transaction', transactionId: trace.transaction.id } : null,
  ).data?.evidence;
  const fact = (label: string) => proof?.receipt.find((item) => item.label === label)?.value;
  const purchase = fact(t('evidence.model.purchase'));
  const extra = fact(t('evidence.model.extraPoints'));
  if (!head) return null;
  const signer = traceView(trace).writes.find((write) => write.signedBy)?.signedBy;
  const memberName = member?.displayName ?? member?.email ?? null;
  return (
    <div className="border-b border-dashed border-base-300 px-5 pt-4 pb-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm opacity-60">{head.title}</p>
        <span className="flex items-center gap-1">
          {/* The Owner reverses a confirmed earn or redemption from here. */}
          {trace.transaction && (
            <ReverseButton
              transaction={trace.transaction}
              summary={
                'figure' in head.amount
                  ? `${head.title}: ${head.amount.figure} ${head.amount.unit}`
                  : head.title
              }
            />
          )}
          <CopyButton value={window.location.href} label={t('trace.tracePanel.copyLink')} />
        </span>
      </div>
      {'figure' in head.amount ? (
        <p
          className={cn(
            'text-4xl leading-tight font-bold tabular-nums',
            head.failed && 'line-through opacity-50',
          )}
        >
          {head.amount.figure} <span className="text-lg font-semibold">{head.amount.unit}</span>
        </p>
      ) : (
        <p className="text-3xl leading-tight font-bold">{head.amount.voucher}</p>
      )}
      {seal && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <EvidenceStateBadge state={seal} />
          {seal === 'confirmed' && signer && (
            <span className="opacity-70">
              {signer === 'customer'
                ? t('trace.tracePanel.signedByTheCustomer')
                : t('trace.tracePanel.signedByOctap')}
            </span>
          )}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-0.5 text-sm">
        <dt className="opacity-60">{t('trace.tracePanel.member')}</dt>
        <dd>
          <Link className="link-hover" to={memberPath(slug, head.memberId)} state={cameFrom}>
            {memberName ?? <span className="font-mono text-xs">{head.memberId}</span>}
          </Link>
        </dd>
        {'serial' in head.amount && (
          <>
            <dt className="opacity-60">{t('trace.tracePanel.serial')}</dt>
            <dd className="font-mono">{head.amount.serial}</dd>
          </>
        )}
        {purchase && (
          <>
            <dt className="opacity-60">{t('evidence.model.purchase')}</dt>
            <dd>{purchase}</dd>
          </>
        )}
        {extra && (
          <>
            <dt className="opacity-60">{t('evidence.model.extraPoints')}</dt>
            <dd>{extra}</dd>
          </>
        )}
        <dt className="opacity-60">{t('trace.tracePanel.at')}</dt>
        <dd className="font-mono">{fmtDateTime(head.at)}</dd>
      </dl>
    </div>
  );
}

/**
 * One fact as a stamped receipt (Trace UI plan): the head, then five steps that answer the owner's
 * questions: who asked, what was recorded, is it proven, who was told, and where it is kept for an
 * auditor. A voucher copy written more than once repeats the questions each write answers.
 */
export function TraceReceipt({ trace }: { trace: Trace }) {
  const view = traceView(trace);
  const { transaction, voucherCopy } = trace;
  const recorded = recordState(trace);
  const start = traceStart(trace);
  const single = view.writes.length <= 1;

  const recordedStep = (
    <ReceiptStep
      key="recorded"
      icon={ReceiptIcon}
      title={t('trace.tracePanel.recordedByOctap')}
      time={stepClock(transaction?.createdAt ?? voucherCopy?.claimedAt, start)}
      step={view.recorded}
      badge={
        recorded && 'word' in recorded ? (
          <WordBadge>{recorded.word}</WordBadge>
        ) : recorded && 'copy' in recorded ? (
          <WordBadge>
            {COPY_FILTER_LABELS[recorded.copy as keyof typeof COPY_FILTER_LABELS] ?? recorded.copy}
          </WordBadge>
        ) : undefined
      }
    >
      {transaction && (
        <p>
          {writeTitle(transaction.transactionType.toLowerCase())}
          {`: ${countOf(transaction.pointsAmount, 'point')}`} ·{' '}
          <span className="font-mono">{transaction.id}</span>
        </p>
      )}
      {voucherCopy && (
        <p>
          {voucherCopy.voucherTitle} · <span className="font-mono">{voucherCopy.serialCode}</span>
        </p>
      )}
    </ReceiptStep>
  );

  const writeSteps = view.writes.flatMap((write, index) => {
    const source = trace.ledger[index];
    const asked = (
      <ReceiptStep
        key={`asked-${index}`}
        icon={ChatCircleText}
        title={t('trace.tracePanel.theShopsRequest')}
        time={stepClock(source.request?.createdAt ?? source.expiredRequest?.occurredAt, start)}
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
          <p>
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
      </ReceiptStep>
    );
    const proven = (
      <ReceiptStep
        key={`proven-${index}`}
        icon={SealCheck}
        title={t('trace.tracePanel.verification')}
        time={stepClock(source.record?.confirmedAt, start)}
        step={write.verify}
        badge={
          // A pending write says what it waits for (the customer, its turn, budget…), not "Verifying…":
          // nothing is being verified while the customer hasn't approved.
          waitingLabel(source) ? (
            <span className="badge badge-soft badge-warning badge-sm whitespace-nowrap">
              {waitingLabel(source)}
            </span>
          ) : (
            VERIFY_BADGE[write.verify.state] && (
              <EvidenceStateBadge state={VERIFY_BADGE[write.verify.state]!} className="badge-sm" />
            )
          )
        }
      >
        {verifyText(write.verify.state, source) && <p>{verifyText(write.verify.state, source)}</p>}
        <WriteTimeline moments={source.timeline} step={source.step} start={start} />
        {write.signedBy && (
          <p>
            {write.signedBy === 'customer'
              ? t('trace.tracePanel.signedByTheCustomer')
              : t('trace.tracePanel.signedByOctap')}
          </p>
        )}
        {source.record?.digest && <VerifyDetails digest={source.record.digest} />}
      </ReceiptStep>
    );
    const kept = (last: boolean) =>
      write.kept && (
        <ReceiptStep
          key={`kept-${index}`}
          icon={Archive}
          title={t('trace.tracePanel.keptForYourAuditor')}
          time={source.sealedIn ? stepClock(source.sealedIn.periodEnd, start) : null}
          step={write.kept}
          last={last}
        />
      );
    return { asked, proven, kept, title: writeTitle(write.step) };
  });

  const toldStep = (last: boolean) => (
    <ReceiptStep
      key="told"
      icon={BellRinging}
      title={t('trace.tracePanel.webhooks')}
      time={stepClock(trace.deliveries[0]?.createdAt, start)}
      step={view.webhooks}
      last={last}
    >
      <ul>
        {trace.deliveries.map((delivery) => (
          <li key={delivery.id}>
            <span className="font-mono">{delivery.eventType}</span> ·{' '}
            {DELIVERY_STATE[delivery.status].label}
            {delivery.lastResponseStatus !== null &&
              ` · HTTP ${delivery.lastResponseStatus}`} ·{' '}
            {t('trace.tracePanel.attemptsOf', {
              n: fmtNumber(delivery.attemptCount),
              max: MAX_ATTEMPTS,
            })}
          </li>
        ))}
      </ul>
      {view.webhooks.note && <p>{view.webhooks.note}</p>}
    </ReceiptStep>
  );

  return (
    <div className="rounded-box border border-base-300 bg-base-100">
      <Head trace={trace} />
      {single ? (
        // One write: the five questions in the order a story reads.
        <ol className="px-5 pt-4" aria-label={t('trace.tracePanel.trace')}>
          {writeSteps[0]?.asked}
          {recordedStep}
          {writeSteps[0]?.proven}
          {toldStep(!view.writes[0]?.kept)}
          {writeSteps[0]?.kept(true)}
        </ol>
      ) : (
        // A voucher copy written more than once: what it is, then each write's own questions.
        <ol className="px-5 pt-4" aria-label={t('trace.tracePanel.trace')}>
          {recordedStep}
          {writeSteps.map((write, index) => (
            <li key={`write-${index}`} className="list-none">
              <p className="mb-2 pl-10 text-xs font-semibold tracking-wide uppercase opacity-60">
                {write.title}
              </p>
              <ol>
                {write.asked}
                {write.proven}
                {write.kept(false)}
              </ol>
            </li>
          ))}
          {toldStep(true)}
        </ol>
      )}
    </div>
  );
}

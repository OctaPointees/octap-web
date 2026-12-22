import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowCounterClockwise, CheckCircle, Coins, Path, Ticket, X } from 'phosphor-react';
import { Button } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath } from '@/app/organization/utils';
import { ReverseDialog } from '@/app/transactions/components/ReverseDialog';
import { useTraceLink, useTrailState } from '@/app/trace/hooks/useTraceLink';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime, fmtNumber, fmtVnd } from '@/utils/format';
import {
  disputeActions,
  disputeKindLabel,
  disputeState,
  openFor,
  OVERDUE_DISPUTE_DAYS,
  pointsFailed,
  rejectedLine,
  waitingForPoints,
  type Dispute,
  type DisputeActions,
} from '../domain/disputes';
import { useDisputeAction } from '../hooks/useDisputes';
import { CreditDialog, ReissueDialog, RejectDialog, ResolveDialog } from './DisputeDialogs';

type Open = 'reject' | 'resolve' | 'reverse' | 'reissue' | 'credit' | null;

/** "Open in Trace" for a transaction or voucher copy the dispute is about, or that fixed it. */
function TraceLink({ traceKey, children }: { traceKey: string; children: ReactNode }) {
  const traceTo = useTraceLink();
  const state = useTrailState();
  return (
    <Link
      to={traceTo(traceKey)}
      state={state}
      className="link link-hover inline-flex items-center gap-1"
    >
      <Path size={14} aria-hidden />
      {children}
    </Link>
  );
}

/** One fact about the dispute: a label and its value. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="opacity-60">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

const lineStatus = (status: string) => t(`disputes.checks.lineStatus.${status}`, status);
const copyStatus = (status: string) => t(`disputes.checks.copyStatus.${status}`, status);

/**
 * What OctaP holds about what was disputed, so whoever answers can check it first: the line and its
 * points, the used voucher, or whether the order already earned and for whom.
 */
function Checks({ dispute }: { dispute: Dispute }) {
  const { slug } = useOrganization();
  const cameFrom = useCameFrom();
  const { transaction, voucher, orderEarn } = dispute;
  const order = dispute.orderReference ?? '';
  const lines: ReactNode[] = [];
  if (transaction)
    lines.push(
      <>
        {t('disputes.checks.transaction', {
          points: fmtNumber(transaction.pointsAmount),
          status: lineStatus(transaction.status),
          at: fmtDateTime(transaction.createdAt),
        })}
        {transaction.voucherTitle &&
          ` · ${t('disputes.checks.boughtVoucher', { title: transaction.voucherTitle })}`}{' '}
        <TraceLink traceKey={transaction.id}>{t('disputes.card.openInTrace')}</TraceLink>
      </>,
    );
  if (voucher)
    lines.push(
      <>
        {t('disputes.checks.voucher', {
          title: voucher.title,
          serial: voucher.serialCode,
          status: copyStatus(voucher.status),
        })}
        {voucher.redeemedAt &&
          ` · ${t('disputes.checks.usedAt', { at: fmtDateTime(voucher.redeemedAt) })}`}
        {voucher.reissuedOwnershipId && ` · ${t('disputes.checks.alreadyReissued')}`}{' '}
        <TraceLink traceKey={voucher.id}>{t('disputes.card.openInTrace')}</TraceLink>
      </>,
    );
  if (dispute.kind === 'NOT_CREDITED')
    lines.push(
      !orderEarn ? (
        t('disputes.checks.noOrderEarn', { order })
      ) : orderEarn.sameMember ? (
        <>
          {t('disputes.checks.ownOrderEarn', {
            order: orderEarn.receiptReference,
            points: fmtNumber(orderEarn.pointsAmount),
            status: lineStatus(orderEarn.status),
          })}{' '}
          <TraceLink traceKey={orderEarn.transactionId}>{t('disputes.card.openInTrace')}</TraceLink>
        </>
      ) : (
        <>
          {t('disputes.checks.otherOrderEarn', {
            order: orderEarn.receiptReference,
            points: fmtNumber(orderEarn.pointsAmount),
          })}{' '}
          <Link
            className="link link-hover"
            to={memberPath(slug, orderEarn.organizationEndUserId)}
            state={cameFrom}
          >
            {orderEarn.memberName ?? t('disputes.checks.anotherMember')}
          </Link>
          . {t('disputes.checks.oneEarnPerOrder')}
        </>
      ),
    );
  if (!lines.length) return null;
  return (
    <section className="rounded-box bg-base-200/60 px-3 py-2 text-sm">
      <h4 className="mb-1 text-xs font-semibold uppercase opacity-60">
        {t('disputes.checks.title')}
      </h4>
      <ul className="flex flex-col gap-1">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

/** What each answer on offer does, in one line each, before anyone presses it. */
function Consequences({ actions, dispute }: { actions: DisputeActions; dispute: Dispute }) {
  const items: string[] = [];
  if (actions.fix) items.push(t(`disputes.consequence.${actions.fix}`));
  if (actions.resolve) items.push(t('disputes.consequence.resolve'));
  if (actions.reject) items.push(t('disputes.consequence.reject'));
  return (
    <div className="flex flex-col gap-1 text-xs opacity-80">
      {actions.ownerCanFix && (
        <p className="rounded-box bg-warning/10 px-3 py-2 text-sm opacity-100">
          {t('disputes.consequence.ownerCanFix', {
            fix: t(`disputes.consequence.fixWords.${actions.ownerCanFix}`),
          })}
        </p>
      )}
      <ul className="list-disc pl-4">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {actions.fix && dispute.status === 'OPEN' && <p>{t('disputes.consequence.code')}</p>}
    </div>
  );
}

/**
 * One dispute: what the member reported and about what, where it stands, and the answers the
 * signed-in person may give. Notes on rejecting or marking handled stay with the business.
 */
export function DisputeCard({ dispute }: { dispute: Dispute }) {
  const { slug, owner } = useOrganization();
  const cameFrom = useCameFrom();
  const action = useDisputeAction(dispute.id);
  const [open, setOpen] = useState<Open>(null);
  const actions = disputeActions(dispute, owner);
  const state = disputeState(dispute);
  const age = openFor(dispute);
  const rejected = rejectedLine(dispute);
  const show = (next: Open) => {
    action.reset();
    setOpen(next);
  };
  const close = () => setOpen(null);
  const common = { onClose: close, pending: action.isPending, error: action.error };

  return (
    <article className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{disputeKindLabel(dispute.kind)}</h3>
          <p className="text-xs opacity-60">
            {t('disputes.card.reported', { at: fmtDateTime(dispute.createdAt) })}
            {age && (
              <span
                className={cn(
                  'ml-2 font-medium',
                  age.days >= OVERDUE_DISPUTE_DAYS ? 'text-warning opacity-100' : '',
                )}
              >
                · {age.label}
              </span>
            )}
          </p>
        </div>
        <span className={cn('badge badge-soft badge-sm shrink-0', state.tone)}>{state.label}</span>
      </header>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <Fact label={t('disputes.card.member')}>
          <Link
            className="link link-hover"
            to={memberPath(slug, dispute.organizationEndUserId)}
            state={cameFrom}
          >
            {dispute.memberName ?? (
              <span className="font-mono text-xs">{dispute.organizationEndUserId}</span>
            )}
          </Link>
        </Fact>
        {dispute.orderReference && (
          <Fact label={t('disputes.card.order')}>
            <span className="font-mono">{dispute.orderReference}</span>
          </Fact>
        )}
        {dispute.purchasedOn && (
          <Fact label={t('disputes.card.purchasedOn')}>{fmtDate(dispute.purchasedOn)}</Fact>
        )}
        {dispute.purchaseAmount !== null && (
          <Fact label={t('disputes.card.amount')}>{fmtVnd(dispute.purchaseAmount)}</Fact>
        )}
        {dispute.transactionId && (
          <Fact label={t('disputes.card.transaction')}>
            <TraceLink traceKey={dispute.transactionId}>{t('disputes.card.openInTrace')}</TraceLink>
          </Fact>
        )}
        {dispute.voucherOwnershipId && (
          <Fact label={t('disputes.card.voucher')}>
            <TraceLink traceKey={dispute.voucherOwnershipId}>
              {t('disputes.card.openInTrace')}
            </TraceLink>
          </Fact>
        )}
        {dispute.note && (
          <Fact label={t('disputes.card.memberNote')}>
            <q className="italic">{dispute.note}</q>
          </Fact>
        )}
      </dl>

      <Checks dispute={dispute} />

      {pointsFailed(dispute) && dispute.resultTransactionId && (
        <p className="rounded-box bg-error/10 px-3 py-2 text-sm">
          {t('disputes.card.pointsFailed')}{' '}
          <TraceLink traceKey={dispute.resultTransactionId}>
            {t('disputes.card.openInTrace')}
          </TraceLink>
        </p>
      )}

      {waitingForPoints(dispute) && dispute.resultTransactionId && (
        <p className="rounded-box bg-info/10 px-3 py-2 text-sm">
          {t('disputes.card.pointsSent')}{' '}
          <TraceLink traceKey={dispute.resultTransactionId}>
            {t('disputes.card.openInTrace')}
          </TraceLink>
        </p>
      )}

      {dispute.status !== 'OPEN' && (
        <div className="flex flex-col gap-1 border-t border-base-300 pt-3 text-sm">
          {rejected && <p>{t('disputes.card.rejectedBecause', { reason: rejected })}</p>}
          {dispute.rejectNote && (
            <p className="text-xs opacity-70">
              {t('disputes.card.internalNote', { note: dispute.rejectNote })}
            </p>
          )}
          {dispute.resolveNote && (
            <p className="text-xs opacity-70">
              {t('disputes.card.internalNote', { note: dispute.resolveNote })}
            </p>
          )}
          {(dispute.resultTransactionId || dispute.resultVoucherOwnershipId) && (
            <p>
              <TraceLink
                traceKey={(dispute.resultTransactionId ?? dispute.resultVoucherOwnershipId)!}
              >
                {t('disputes.card.openTheFix')}
              </TraceLink>
            </p>
          )}
          {dispute.closedAt && (
            <p className="text-xs opacity-60">
              {dispute.closedBy
                ? t('disputes.card.closedBy', {
                    at: fmtDateTime(dispute.closedAt),
                    name: dispute.closedByName ?? t('disputes.card.someone'),
                  })
                : t('disputes.card.closedOnItsOwn', { at: fmtDateTime(dispute.closedAt) })}
            </p>
          )}
        </div>
      )}

      {(actions.fix || actions.resolve || actions.reject) && (
        <footer className="mt-auto flex flex-col gap-3 border-t border-base-300 pt-3">
          <Consequences actions={actions} dispute={dispute} />
          <div className="flex flex-wrap gap-2">
            {actions.fix === 'reverse' && (
              <Button
                className="btn-sm btn-outline"
                icon={ArrowCounterClockwise}
                onClick={() => show('reverse')}
              >
                {t('disputes.actions.reverse')}
              </Button>
            )}
            {actions.fix === 'reissue' && (
              <Button className="btn-sm btn-primary" icon={Ticket} onClick={() => show('reissue')}>
                {t('disputes.actions.reissue')}
              </Button>
            )}
            {actions.fix === 'credit' && (
              <Button className="btn-sm btn-primary" icon={Coins} onClick={() => show('credit')}>
                {t('disputes.actions.addPoints')}
              </Button>
            )}
            {actions.resolve && (
              <Button className="btn-sm" icon={CheckCircle} onClick={() => show('resolve')}>
                {t('disputes.actions.markHandled')}
              </Button>
            )}
            {actions.reject && (
              <Button
                className="btn-sm btn-ghost text-error"
                icon={X}
                onClick={() => show('reject')}
              >
                {t('disputes.actions.reject')}
              </Button>
            )}
          </div>
        </footer>
      )}

      <RejectDialog
        {...common}
        kind={dispute.kind}
        open={open === 'reject'}
        onReject={(body) => action.mutateAsync({ kind: 'reject', body })}
      />
      <ResolveDialog
        {...common}
        open={open === 'resolve'}
        onResolve={(body) => action.mutateAsync({ kind: 'resolve', body })}
      />
      <ReverseDialog
        open={open === 'reverse'}
        onClose={close}
        pending={action.isPending}
        error={action.error}
        summary={
          dispute.transaction
            ? t('disputes.checks.transaction', {
                points: fmtNumber(dispute.transaction.pointsAmount),
                status: lineStatus(dispute.transaction.status),
                at: fmtDateTime(dispute.transaction.createdAt),
              })
            : disputeKindLabel(dispute.kind)
        }
        onReverse={(body) => action.mutateAsync({ kind: 'reverse', body })}
      />
      <ReissueDialog
        {...common}
        open={open === 'reissue'}
        onReissue={(body) => action.mutateAsync({ kind: 'reissue', body })}
      />
      <CreditDialog
        {...common}
        open={open === 'credit'}
        dispute={dispute}
        onCredit={(body) => action.mutateAsync({ kind: 'credit', body })}
      />
    </article>
  );
}

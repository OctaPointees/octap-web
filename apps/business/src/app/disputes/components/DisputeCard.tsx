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
import { fmtDate, fmtDateTime, fmtVnd } from '@/utils/format';
import {
  disputeActions,
  disputeKindLabel,
  disputeState,
  rejectedLine,
  waitingForPoints,
  type Dispute,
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
              {t('disputes.card.closed', { at: fmtDateTime(dispute.closedAt) })}
            </p>
          )}
        </div>
      )}

      {(actions.fix || actions.resolve || actions.reject) && (
        <footer className="mt-auto flex flex-wrap gap-2 border-t border-base-300 pt-3">
          {actions.fix === 'reverse' && (
            <Button
              className="btn-sm btn-primary"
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
            <Button className="btn-sm btn-ghost text-error" icon={X} onClick={() => show('reject')}>
              {t('disputes.actions.reject')}
            </Button>
          )}
        </footer>
      )}

      <RejectDialog
        {...common}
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
        summary={disputeKindLabel(dispute.kind)}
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

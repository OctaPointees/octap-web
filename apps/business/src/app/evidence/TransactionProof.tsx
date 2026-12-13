import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowSquareOut, Path, Scales, ShieldCheck } from 'phosphor-react';
import { Button, SidePanel } from '@octap/shared/components';
import {
  EVIDENCE_PARAM,
  EVIDENCE_STATES,
  explorerUrl,
  shortId,
  useLedgerNetwork,
  type Evidence,
} from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { sealedPeriodPath } from '@/app/organization/utils';
import { useTrace } from '@/app/trace/hooks/useTrace';
import { traceSearch, traceView, type Trace } from '@/app/trace/domain/trace';
import { CopyButton } from '@/components/shared/Controls';
import { cn } from '@/utils/cn';
import { fmtDateTime } from '@/utils/format';
import { t } from '@octap/shared/i18n';

/** A heading for one part of the proof. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 text-sm">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

const fact = (evidence: Evidence, label: string) =>
  evidence.receipt.find((item) => item.label === label)?.value;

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
  const { pathname, search } = useLocation();
  const view = trace ? traceView(trace) : null;
  const kept = view?.writes[0]?.kept ?? null;
  const sealedDay = kept?.links.find((link) => link.type === 'sealedDay');
  // The receipt's rows by their label, which the shared evidence words write.
  const memberName = fact(evidence, t('evidence.model.member'));
  const order = fact(evidence, t('evidence.model.order'));
  const purchase = fact(evidence, t('evidence.model.purchase'));
  const extra = fact(evidence, t('evidence.model.extraPoints'));
  const digest = evidence.explorer?.id ?? null;
  const recordedAt = trace?.transaction?.createdAt ?? null;
  const signedBy = view?.writes[0]?.signedBy;
  const proven = evidence.state === 'confirmed';
  const explorer = evidence.explorer ? explorerUrl(network, evidence.explorer) : null;
  // The story of what happened is the trace's: it opens in place of the proof.
  const besides = new URLSearchParams(search);
  besides.delete(EVIDENCE_PARAM);
  const traceLink = `${pathname}${traceSearch(besides.toString(), transactionId)}`;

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

      <Part title={t('evidence.transactionProof.isItProven')}>
        <p className="opacity-80">
          {proven
            ? signedBy === 'customer'
              ? t('evidence.transactionProof.verifiedSignedByCustomer')
              : signedBy
                ? t('evidence.transactionProof.verifiedSignedByOctap')
                : t('evidence.transactionProof.verifiedNoOneCanChange')
            : evidence.proves}
        </p>
        {digest && (
          // The last step, where Sui is named: the record's own ID, to look up or quote.
          <p className="flex flex-wrap items-center gap-2 text-xs">
            <span className="opacity-70">{t('evidence.transactionProof.suiTransaction')}</span>
            <code className="font-mono" title={digest}>
              {shortId(digest)}
            </code>
            <CopyButton value={digest} label={t('evidence.transactionProof.copy')} />
            {network && (
              <span className="opacity-60">
                {t('evidence.transactionProof.onSuiNetwork', { network })}
              </span>
            )}
          </p>
        )}
        {explorer && (
          <a
            href={explorer}
            target="_blank"
            rel="noreferrer noopener"
            className="btn btn-sm btn-outline btn-primary w-fit"
          >
            {t('evidence.transactionProof.checkItYourself')}{' '}
            <ArrowSquareOut size={14} aria-hidden />
          </a>
        )}
      </Part>

      {kept && (
        <Part title={t('evidence.transactionProof.keptForYourAuditor')}>
          <p className="opacity-80">{kept.absent ?? kept.note}</p>
          {owner && sealedDay && (
            <Link to={sealedPeriodPath(slug, sealedDay.id)} className="btn btn-sm w-fit">
              {t('evidence.transactionProof.openTheSealedDay')}
            </Link>
          )}
        </Part>
      )}

      <Link to={traceLink} className="btn btn-sm w-fit gap-1.5">
        <Path size={16} aria-hidden /> {t('evidence.transactionProof.seeTheFullTrace')}
      </Link>
    </div>
  );
}

/**
 * A transaction's proof, opened by its Verified badge: is this figure real? The figure and what it
 * was for, whether it is verified and by whom, the record to check it yourself, and the sealed day
 * that keeps it. What happened step by step is the trace's, one click away.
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

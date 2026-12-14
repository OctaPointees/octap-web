import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft } from 'phosphor-react';
import type { PlatformPaymentTransfersGetResponse } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  fmtMoment,
  fmtVnd,
  reasonLabel,
  refundable,
  TRANSFER_STATUS_LABELS,
  TRANSFER_STATUS_TONES,
} from '../domain';
import { useTransfer } from '../hooks';
import { BillingLayout, PageTitle } from '../components/Bits';
import { TransferActionDialogs, type TransferAction as Action } from './TransferActions';
import { t } from '@octap/shared/i18n';

const ACTION_LABELS = {
  get PAY() {
    return t('billing.transferDetailPage.paidAnOrder');
  },
  get REFUND() {
    return t('billing.transferDetailPage.recordedARefund');
  },
  get IGNORE() {
    return t('billing.transferDetailPage.setAside');
  },
};

/**
 * One transfer: what SePay reported, what Core made of it, and what a System Admin did. An
 * unmatched one can pay an order, be refunded (outside OctaP, recorded here) or be set aside.
 */
export function TransferDetailPage() {
  const { transferId = '' } = useParams();
  const transfer = useTransfer(transferId);
  const [action, setAction] = useState<Action>(null);
  // The list's status filter came along in the link, for Back.
  const { search } = useLocation();

  return (
    <BillingLayout>
      <Link to={{ pathname: '..', search }} relative="path" className="btn btn-ghost btn-sm w-fit">
        <ArrowLeft size={16} aria-hidden /> {t('billing.transferDetailPage.transfers')}
      </Link>
      {transfer.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          {t('billing.transferDetailPage.couldntLoadThisTransfer')}
          <Button className="btn-sm" onClick={() => void transfer.refetch()}>
            {t('billing.transferDetailPage.retry')}
          </Button>
        </div>
      ) : !transfer.data ? (
        <span
          className="loading loading-spinner loading-lg mx-auto my-12"
          aria-label={t('billing.transferDetailPage.loading')}
        />
      ) : (
        <TransferView transfer={transfer.data} action={action} onAction={setAction} />
      )}
    </BillingLayout>
  );
}

function TransferView({
  transfer,
  action,
  onAction,
}: {
  transfer: PlatformPaymentTransfersGetResponse;
  action: Action;
  onAction: (action: Action) => void;
}) {
  const unmatched = transfer.status === 'UNMATCHED';
  const left = refundable(transfer);
  const close = () => onAction(null);

  return (
    <>
      <PageTitle
        title={fmtVnd(transfer.amountVnd)}
        description={t(
          transfer.transferType === 'in'
            ? 'billing.transferDetailPage.receivedAtThrough'
            : 'billing.transferDetailPage.sentAtThrough',
          { at: fmtMoment(transfer.transactionAt), gateway: transfer.gateway },
        )}
        actions={
          <>
            {unmatched && (
              <Button className="btn-primary btn-sm" onClick={() => onAction('pay')}>
                {t('billing.transferDetailPage.payAnOrder')}
              </Button>
            )}
            {left > 0 && (
              <Button className="btn-sm" onClick={() => onAction('refund')}>
                {t('billing.transferDetailPage.recordRefund')}
              </Button>
            )}
            {unmatched && (
              <Button className="btn-ghost btn-sm" onClick={() => onAction('ignore')}>
                {t('billing.transferDetailPage.setAside')}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-box border border-base-300 p-3">
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="opacity-60">{t('billing.transferDetailPage.status')}</dt>
            <dd>
              <span
                className={cn('badge badge-soft badge-sm', TRANSFER_STATUS_TONES[transfer.status])}
              >
                {TRANSFER_STATUS_LABELS[transfer.status]}
              </span>
              {transfer.reason && <span className="ml-2">{reasonLabel(transfer.reason)}</span>}
            </dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.content')}</dt>
            <dd className="font-mono break-all">{transfer.content}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.paymentCode')}</dt>
            <dd className="font-mono">{transfer.code ?? '—'}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.bankReference')}</dt>
            <dd className="font-mono">{transfer.referenceCode ?? '—'}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.account')}</dt>
            <dd className="font-mono">{transfer.accountNumber}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.organization')}</dt>
            <dd>
              {transfer.organizationId ? (
                <Link
                  to={`/billing/licenses/${transfer.organizationId}`}
                  className="link font-mono"
                >
                  {transfer.organizationId.slice(0, 8)}
                </Link>
              ) : (
                t('billing.transferDetailPage.unknown')
              )}
            </dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.order')}</dt>
            <dd className="font-mono">{transfer.orderId ?? '—'}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.overpaid')}</dt>
            <dd className="tabular-nums">{fmtVnd(transfer.overpaidVnd)}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.refunded')}</dt>
            <dd className="tabular-nums">{fmtVnd(transfer.refundedVnd)}</dd>
            <dt className="opacity-60">{t('billing.transferDetailPage.reportedBy')}</dt>
            <dd>
              {transfer.source === 'WEBHOOK'
                ? t('billing.transferDetailPage.sepayWebhook')
                : t('billing.transferDetailPage.dailyReconciliation')}
            </dd>
          </dl>
        </section>

        <section className="flex flex-col gap-2 rounded-box border border-base-300 p-3">
          <h2 className="font-semibold">{t('billing.transferDetailPage.whatWasDone')}</h2>
          {transfer.actions.length ? (
            <ol className="flex flex-col gap-2 text-sm">
              {transfer.actions.map((a) => (
                <li key={a.id} className="rounded-field bg-base-200 p-2">
                  <span className="font-medium">{ACTION_LABELS[a.action]}</span>
                  {a.amountVnd !== null && <span> · {fmtVnd(a.amountVnd)}</span>}
                  <span className="opacity-60"> · {fmtMoment(a.createdAt)}</span>
                  <p className="mt-1">{a.reason}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm opacity-60">{t('billing.transferDetailPage.nothingYet')}</p>
          )}
          <details>
            <summary className="cursor-pointer text-sm opacity-70">
              {t('billing.transferDetailPage.sepaysPayload')}
            </summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-field bg-base-200 p-3 text-xs">
              {JSON.stringify(transfer.raw, null, 2)}
            </pre>
          </details>
        </section>
      </div>

      <TransferActionDialogs transfer={transfer} action={action} onClose={close} />
    </>
  );
}

import { useState } from 'react';
import { Link, useParams } from 'react-router';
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

const ACTION_LABELS = { PAY: 'Paid an order', REFUND: 'Recorded a refund', IGNORE: 'Set aside' };

/**
 * One transfer: what SePay reported, what Core made of it, and what a System Admin did. An
 * unmatched one can pay an order, be refunded (outside OctaP, recorded here) or be set aside.
 */
export function TransferDetailPage() {
  const { transferId = '' } = useParams();
  const transfer = useTransfer(transferId);
  const [action, setAction] = useState<Action>(null);

  return (
    <BillingLayout>
      <Link to=".." relative="path" className="btn btn-ghost btn-sm w-fit">
        <ArrowLeft size={16} aria-hidden /> Transfers
      </Link>
      {transfer.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          Couldn't load this transfer.
          <Button className="btn-sm" onClick={() => void transfer.refetch()}>
            Retry
          </Button>
        </div>
      ) : !transfer.data ? (
        <span className="loading loading-spinner loading-lg mx-auto my-12" aria-label="Loading" />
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
        description={`${transfer.transferType === 'in' ? 'Received' : 'Sent'} ${fmtMoment(transfer.transactionAt)} through ${transfer.gateway}`}
        actions={
          <>
            {unmatched && (
              <Button className="btn-primary btn-sm" onClick={() => onAction('pay')}>
                Pay an order
              </Button>
            )}
            {left > 0 && (
              <Button className="btn-sm" onClick={() => onAction('refund')}>
                Record refund
              </Button>
            )}
            {unmatched && (
              <Button className="btn-ghost btn-sm" onClick={() => onAction('ignore')}>
                Set aside
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-box border border-base-300 p-4">
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="opacity-60">Status</dt>
            <dd>
              <span
                className={cn('badge badge-soft badge-sm', TRANSFER_STATUS_TONES[transfer.status])}
              >
                {TRANSFER_STATUS_LABELS[transfer.status]}
              </span>
              {transfer.reason && <span className="ml-2">{reasonLabel(transfer.reason)}</span>}
            </dd>
            <dt className="opacity-60">Content</dt>
            <dd className="font-mono break-all">{transfer.content}</dd>
            <dt className="opacity-60">Payment code</dt>
            <dd className="font-mono">{transfer.code ?? '—'}</dd>
            <dt className="opacity-60">Bank reference</dt>
            <dd className="font-mono">{transfer.referenceCode ?? '—'}</dd>
            <dt className="opacity-60">Account</dt>
            <dd className="font-mono">{transfer.accountNumber}</dd>
            <dt className="opacity-60">Organization</dt>
            <dd>
              {transfer.organizationId ? (
                <Link
                  to={`/billing/licenses/${transfer.organizationId}`}
                  className="link font-mono"
                >
                  {transfer.organizationId.slice(0, 8)}
                </Link>
              ) : (
                'Unknown'
              )}
            </dd>
            <dt className="opacity-60">Order</dt>
            <dd className="font-mono">{transfer.orderId ?? '—'}</dd>
            <dt className="opacity-60">Overpaid</dt>
            <dd className="tabular-nums">{fmtVnd(transfer.overpaidVnd)}</dd>
            <dt className="opacity-60">Refunded</dt>
            <dd className="tabular-nums">{fmtVnd(transfer.refundedVnd)}</dd>
            <dt className="opacity-60">Reported by</dt>
            <dd>{transfer.source === 'WEBHOOK' ? 'SePay webhook' : 'Daily reconciliation'}</dd>
          </dl>
        </section>

        <section className="flex flex-col gap-3 rounded-box border border-base-300 p-4">
          <h2 className="font-semibold">What was done</h2>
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
            <p className="text-sm opacity-60">Nothing yet.</p>
          )}
          <details>
            <summary className="cursor-pointer text-sm opacity-70">SePay's payload</summary>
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

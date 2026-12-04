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
import { useTransfer, useTransferAction } from '../hooks';
import { PageTitle, ReasonDialog } from '../components/Bits';

type Action = 'pay' | 'refund' | 'ignore' | null;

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
    <div className="flex flex-col gap-4">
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
    </div>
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
  const act = useTransferAction(transfer.id);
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

      <PayDialog
        open={action === 'pay'}
        onOpenChange={(open) => !open && close()}
        matchedOrderId={transfer.orderId}
        loading={act.isPending}
        onPay={(orderId, reason) =>
          act.mutate({ kind: 'pay', orderId, reason }, { onSuccess: close })
        }
      />
      <RefundDialog
        open={action === 'refund'}
        onOpenChange={(open) => !open && close()}
        max={left}
        loading={act.isPending}
        onRefund={(amountVnd, bankReference, reason) =>
          act.mutate({ kind: 'refund', amountVnd, bankReference, reason }, { onSuccess: close })
        }
      />
      <ReasonDialog
        open={action === 'ignore'}
        onOpenChange={(open) => !open && close()}
        title="Set this transfer aside?"
        description="Use it for money that isn't an OctaP payment. It stays on record as ignored."
        confirmLabel="Set aside"
        tone="warning"
        loading={act.isPending}
        onConfirm={(reason) => act.mutate({ kind: 'ignore', reason }, { onSuccess: close })}
      />
    </>
  );
}

/**
 * Pays a pending order with this transfer, as if it had matched: the order it was matched to (late
 * or short), or another one by its id (a wrong code).
 */
function PayDialog({
  open,
  onOpenChange,
  matchedOrderId,
  loading,
  onPay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchedOrderId: string | null;
  loading: boolean;
  onPay: (orderId: string | undefined, reason: string) => void;
}) {
  const [orderId, setOrderId] = useState('');
  const typed = orderId.trim();
  return (
    <ReasonDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setOrderId('');
        onOpenChange(next);
      }}
      title="Pay an order with this transfer"
      description="The order must still be waiting for payment. Its license is granted as if the transfer had matched."
      confirmLabel="Pay order"
      loading={loading}
      canConfirm={!!matchedOrderId || !!typed}
      onConfirm={(reason) => onPay(typed || undefined, reason)}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Order ID</span>
        <input
          className="input w-full font-mono"
          value={orderId}
          placeholder={matchedOrderId ?? 'The order the Owner placed'}
          onChange={(event) => setOrderId(event.target.value)}
        />
        <span className="text-xs opacity-60">
          {matchedOrderId
            ? 'Leave empty to pay the order this transfer was matched to.'
            : "This transfer's code matched no order. Ask the Owner for the order's ID."}
        </span>
      </label>
    </ReasonDialog>
  );
}

/** Records money sent back from the bank. SePay can't refund, so this only writes it down. */
function RefundDialog({
  open,
  onOpenChange,
  max,
  loading,
  onRefund,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  max: number;
  loading: boolean;
  onRefund: (amountVnd: number, bankReference: string | undefined, reason: string) => void;
}) {
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const value = amount.trim() ? Number(amount.trim()) : max;
  const valid = Number.isInteger(value) && value > 0 && value <= max;
  return (
    <ReasonDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setAmount('');
          setReference('');
        }
        onOpenChange(next);
      }}
      title="Record a refund"
      description="Send the money back from the bank first. This only records it."
      confirmLabel="Record refund"
      loading={loading}
      canConfirm={valid}
      onConfirm={(reason) => onRefund(value, reference.trim() || undefined, reason)}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Amount (VND)</span>
        <input
          type="number"
          min={1}
          max={max}
          className={cn('input w-full', !valid && 'input-error')}
          value={amount}
          placeholder={String(max)}
          onChange={(event) => setAmount(event.target.value)}
        />
        <span className={cn('text-xs', valid ? 'opacity-60' : 'text-error')}>
          At most {fmtVnd(max)}. Empty means all of it.
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Bank reference (optional)</span>
        <input
          className="input w-full font-mono"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      </label>
    </ReasonDialog>
  );
}

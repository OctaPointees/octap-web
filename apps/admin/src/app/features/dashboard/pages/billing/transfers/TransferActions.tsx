import { useState } from 'react';
import type { PaymentTransferDto } from '@octap/internal-sdk';
import { cn } from '@octap/shared/utils';
import { fmtVnd, refundable } from '../domain';
import { useTransferAction } from '../hooks';
import { ReasonDialog } from '../components/Bits';

/** What a System Admin can do with a transfer; `null`: nothing open. */
export type TransferAction = 'pay' | 'refund' | 'ignore' | null;

/**
 * The dialogs behind a transfer's actions: pay an order, record a refund, or set it aside. Used
 * by the list's row buttons and by the transfer's own page.
 */
export function TransferActionDialogs({
  transfer,
  action,
  onClose,
}: {
  transfer: Pick<
    PaymentTransferDto,
    'id' | 'status' | 'amountVnd' | 'overpaidVnd' | 'refundedVnd' | 'orderId'
  >;
  action: TransferAction;
  onClose: () => void;
}) {
  const act = useTransferAction(transfer.id);
  return (
    <>
      <PayDialog
        open={action === 'pay'}
        onOpenChange={(open) => !open && onClose()}
        matchedOrderId={transfer.orderId}
        loading={act.isPending}
        onPay={(orderId, reason) =>
          act.mutate({ kind: 'pay', orderId, reason }, { onSuccess: onClose })
        }
      />
      <RefundDialog
        open={action === 'refund'}
        onOpenChange={(open) => !open && onClose()}
        max={refundable(transfer)}
        loading={act.isPending}
        onRefund={(amountVnd, bankReference, reason) =>
          act.mutate({ kind: 'refund', amountVnd, bankReference, reason }, { onSuccess: onClose })
        }
      />
      <ReasonDialog
        open={action === 'ignore'}
        onOpenChange={(open) => !open && onClose()}
        title="Set this transfer aside?"
        description="Use it for money that isn't an OctaP payment. It stays on record as ignored."
        confirmLabel="Set aside"
        tone="warning"
        loading={act.isPending}
        onConfirm={(reason) => act.mutate({ kind: 'ignore', reason }, { onSuccess: onClose })}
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

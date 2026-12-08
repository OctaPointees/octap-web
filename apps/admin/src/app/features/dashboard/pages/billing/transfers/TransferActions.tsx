import { useState } from 'react';
import type { LicenseOrderDto, PaymentTransferDto } from '@octap/internal-sdk';
import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { useOrganizations } from '../../observability/hooks';
import { fmtVnd, refundable } from '../domain';
import { usePendingOrders, useTransferAction } from '../hooks';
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
    'id' | 'status' | 'amountVnd' | 'overpaidVnd' | 'refundedVnd' | 'orderId' | 'organizationId'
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
        transfer={transfer}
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
 * The orders to offer, best guess first: the transfer's organization, then those for exactly the
 * amount received, then newest.
 */
function rankOrders(
  orders: LicenseOrderDto[],
  transfer: { amountVnd: number; organizationId: string | null },
) {
  const score = (order: LicenseOrderDto) =>
    (order.organizationId === transfer.organizationId ? 2 : 0) +
    (order.amountVnd === transfer.amountVnd ? 1 : 0);
  return [...orders].sort((a, b) => score(b) - score(a));
}

/**
 * Pays a pending order with this transfer, as if it had matched: the order it was matched to (late
 * or short), or one picked from the orders waiting for payment (a wrong code).
 */
function PayDialog({
  open,
  onOpenChange,
  matchedOrderId,
  transfer,
  loading,
  onPay,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchedOrderId: string | null;
  transfer: { amountVnd: number; organizationId: string | null };
  loading: boolean;
  onPay: (orderId: string | undefined, reason: string) => void;
}) {
  const [orderId, setOrderId] = useState('');
  const orders = usePendingOrders(open);
  const organizations = useOrganizations();
  const nameOf = (id: string) =>
    organizations.data?.find((organization) => organization.id === id)?.name ?? 'Organization';
  const ranked = rankOrders(orders.data ?? [], transfer).filter(
    (order) => order.id !== matchedOrderId,
  );
  const matched = orders.data?.find((order) => order.id === matchedOrderId);
  const picked = orderId || undefined;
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
      canConfirm={!!matchedOrderId || !!picked}
      onConfirm={(reason) => onPay(picked, reason)}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Order</span>
        <select
          className="select w-full"
          value={orderId}
          disabled={!orders.data && !matchedOrderId}
          onChange={(event) => setOrderId(event.target.value)}
        >
          <option value="">
            {matchedOrderId
              ? `The order this transfer was matched to${matched ? `: ${nameOf(matched.organizationId)} · ${matched.planName} · ${fmtVnd(matched.amountVnd)} · ${matched.paymentCode}` : ''}`
              : orders.data
                ? 'Pick an order'
                : orders.error
                  ? 'Orders unavailable'
                  : 'Loading orders…'}
          </option>
          {ranked.map((order) => (
            <option key={order.id} value={order.id}>
              {[
                nameOf(order.organizationId),
                `${order.planName}, ${order.termMonths} month${order.termMonths === 1 ? '' : 's'}`,
                fmtVnd(order.amountVnd),
                order.paymentCode,
                order.state === 'EXPIRED' && 'expired',
                order.amountVnd === transfer.amountVnd && 'same amount',
              ]
                .filter(Boolean)
                .join(' · ')}
            </option>
          ))}
        </select>
        {orders.error ? (
          <span role="alert" className="flex items-center gap-2 text-xs text-error">
            Couldn&apos;t load the orders.
            <Button className="btn-ghost btn-xs" onClick={() => void orders.refetch()}>
              Retry
            </Button>
          </span>
        ) : (
          <span className="text-xs opacity-60">
            {matchedOrderId
              ? 'Keep it to pay the order this transfer was matched to, or pick another.'
              : orders.data && !ranked.length
                ? 'No order is waiting for payment.'
                : `This transfer's code matched no order. Orders waiting for payment, expired ones too; this organization's and those for ${fmtVnd(transfer.amountVnd)} first.`}
          </span>
        )}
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

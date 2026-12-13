import { useState } from 'react';
import type { LicenseOrderDto, PaymentTransferDto } from '@octap/internal-sdk';
import { Button, Select } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { useOrganizations } from '../../observability/hooks';
import { fmtVnd, refundable } from '../domain';
import { usePendingOrders, useTransferAction } from '../hooks';
import { ReasonDialog } from '../components/Bits';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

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
        title={t('billing.transferActions.setThisTransferAside')}
        description={t('billing.transferActions.useItForMoneyThatIsnt')}
        confirmLabel={t('billing.transferActions.setAside')}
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
    organizations.data?.find((organization) => organization.id === id)?.name ??
    t('billing.transferActions.organization');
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
      title={t('billing.transferActions.payAnOrderWithThisTransfer')}
      description={t('billing.transferActions.theOrderMustStillBeWaiting')}
      confirmLabel={t('billing.transferActions.payOrder')}
      loading={loading}
      canConfirm={!!matchedOrderId || !!picked}
      onConfirm={(reason) => onPay(picked, reason)}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t('billing.transferActions.order')}</span>
        <Select
          className="w-full font-normal"
          label={t('billing.transferActions.order')}
          value={orderId}
          disabled={!orders.data && !matchedOrderId}
          onValueChange={setOrderId}
          options={[
            {
              value: '',
              label: matchedOrderId
                ? t('billing.transferActions.theOrderThisTransferWasMatched', {
                    value: matched
                      ? `: ${nameOf(matched.organizationId)} · ${matched.planName} · ${fmtVnd(matched.amountVnd)} · ${matched.paymentCode}`
                      : '',
                  })
                : orders.data
                  ? t('billing.transferActions.pickAnOrder')
                  : orders.error
                    ? t('billing.transferActions.ordersUnavailable')
                    : t('billing.transferActions.loadingOrders'),
            },
            ...ranked.map((order) => ({
              value: order.id,
              label: [
                nameOf(order.organizationId),
                `${order.planName}, ${countOf(order.termMonths, 'month')}`,
                fmtVnd(order.amountVnd),
                order.paymentCode,
                order.state === 'EXPIRED' && t('billing.transferActions.expiredLower'),
                order.amountVnd === transfer.amountVnd && t('billing.transferActions.sameAmount'),
              ]
                .filter(Boolean)
                .join(' · '),
            })),
          ]}
        />
        {orders.error ? (
          <span role="alert" className="flex items-center gap-2 text-xs text-error">
            {t('billing.transferActions.couldntLoadTheOrders')}
            <Button className="btn-ghost btn-xs" onClick={() => void orders.refetch()}>
              {t('billing.transferActions.retry')}
            </Button>
          </span>
        ) : (
          <span className="text-xs opacity-60">
            {matchedOrderId
              ? t('billing.transferActions.keepItToPayTheOrder')
              : orders.data && !ranked.length
                ? t('billing.transferActions.noOrderIsWaitingForPayment')
                : t('billing.transferActions.thisTransfersCodeMatchedNoOrder', {
                    amountVnd: fmtVnd(transfer.amountVnd),
                  })}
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
      title={t('billing.transferActions.recordARefund')}
      description={t('billing.transferActions.sendTheMoneyBackFromThe')}
      confirmLabel={t('billing.transferActions.recordRefund')}
      loading={loading}
      canConfirm={valid}
      onConfirm={(reason) => onRefund(value, reference.trim() || undefined, reason)}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t('billing.transferActions.amountVnd')}</span>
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
          {t('billing.transferActions.atMostMaxEmptyMeansAll', {
            max: fmtVnd(max),
          })}
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">
          {t('billing.transferActions.bankReferenceOptional')}
        </span>
        <input
          className="input w-full font-mono"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      </label>
    </ReasonDialog>
  );
}

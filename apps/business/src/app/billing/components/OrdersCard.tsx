import { useMemo } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Clock, QrCode, Receipt } from 'phosphor-react';
import type { LicenseOrderDto } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { useNow } from '@octap/shared/notifications';
import { cn } from '@octap/shared/utils';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDate, fmtVnd } from '@/utils/format';
import { countdown, ORDER_STATE_LABELS, ORDER_STATE_TONES, orderStateAt } from '../domain/license';

/** The payment waiting, beside the license, so an unfinished one is never missed. */
export function PendingOrderCard({
  order,
  kind,
  onShow,
  onCancel,
}: {
  order: LicenseOrderDto;
  /** What buying it does: "renewal" or "upgrade", or nothing for a first license. */
  kind: string | null;
  onShow: () => void;
  onCancel: () => void;
}) {
  const now = useNow(1000);
  return (
    <section className="animate-rise flex flex-col rounded-box border border-warning/40 [animation-delay:60ms] bg-[color-mix(in_oklab,var(--color-warning)_7%,var(--color-base-100))] p-6">
      <header className="flex items-center justify-between gap-2 text-warning">
        <h2 className="text-sm font-semibold">Payment waiting</h2>
        <Tooltip.Root>
          <Tooltip.Trigger
            render={<span />}
            tabIndex={0}
            className="flex items-center gap-1.5 rounded-field font-mono text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-warning"
          >
            <Clock size={16} weight="bold" aria-hidden />
            <span className="sr-only">Expires in </span>
            {countdown(order.expiresAt, now)}
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={6} className="z-50">
              <Tooltip.Popup className="max-w-64 rounded-field bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg">
                Time left to pay. After that, this QR code stops working.
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </header>

      <div className="my-auto py-5">
        <p className="text-sm text-warning">
          {order.planName} · {order.termMonths} months{kind && ` ${kind}`}
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
          {fmtVnd(order.amountVnd)}
        </p>
        <p className="mt-2 text-xs text-warning">
          Transfer content: <span className="font-mono">{order.paymentCode}</span>
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button className="btn-primary flex-1" onClick={onShow}>
          <QrCode size={18} className="mr-2" aria-hidden /> Show QR code
        </Button>
        <Button className="btn-ghost text-warning" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  );
}

const column = createColumnHelper<LicenseOrderDto>();

/** Every order the Owner placed, newest first. A pending one opens its QR again. */
export function OrdersCard({
  orders,
  error,
  onRetry,
  onOpen,
}: {
  orders: LicenseOrderDto[] | undefined;
  error: unknown;
  onRetry: () => void;
  onOpen: (order: LicenseOrderDto) => void;
}) {
  const now = useNow();
  const columns = useMemo(
    () => [
      column.accessor((order) => Date.parse(order.createdAt), {
        id: 'created',
        header: 'Date',
        size: 130,
        cell: ({ row }) => <span className="text-sm">{fmtDate(row.original.createdAt)}</span>,
      }),
      column.accessor('planName', {
        header: 'Plan',
        size: 140,
        cell: ({ row }) => (
          <span className="text-sm">
            <span className="font-semibold">{row.original.planName}</span>
            <span className="block text-xs opacity-60">{row.original.termMonths} months</span>
          </span>
        ),
      }),
      column.accessor('amountVnd', {
        header: 'Amount',
        size: 150,
        cell: ({ getValue }) => (
          <span className="text-sm font-medium tabular-nums">{fmtVnd(getValue())}</span>
        ),
      }),
      column.accessor('paymentCode', {
        header: 'Transfer content',
        size: 160,
        cell: ({ getValue }) => <span className="font-mono text-xs opacity-80">{getValue()}</span>,
      }),
      column.accessor((order) => orderStateAt(order, now), {
        id: 'state',
        header: 'Status',
        size: 170,
        cell: ({ row, getValue }) => {
          const state = getValue();
          return (
            <span className="block">
              <span className={cn('badge badge-soft badge-sm', ORDER_STATE_TONES[state])}>
                {ORDER_STATE_LABELS[state]}
              </span>
              {state === 'PAID' && row.original.paidAt && (
                <span className="mt-0.5 block text-xs opacity-60">
                  {fmtDate(row.original.paidAt)}
                </span>
              )}
            </span>
          );
        },
      }),
      column.display({
        id: 'actions',
        size: 110,
        enableSorting: false,
        cell: ({ row }) =>
          orderStateAt(row.original, now) === 'PENDING' ? (
            <span className="flex justify-end">
              <Button
                className="btn-sm border-base-300 bg-base-100 text-primary"
                onClick={() => onOpen(row.original)}
              >
                View QR
              </Button>
            </span>
          ) : null,
      }),
    ],
    [now, onOpen],
  );

  return (
    <Card
      title="Payments"
      actions={
        orders?.length ? (
          <span className="text-sm opacity-60">
            {orders.length} record{orders.length === 1 ? '' : 's'}
          </span>
        ) : null
      }
      className="animate-rise overflow-hidden [animation-delay:180ms]"
      bodyClassName="p-0 pt-4"
    >
      {error ? (
        <div className="p-5">
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      ) : !orders ? (
        <Loader variant="loading2" block className="min-h-32" />
      ) : !orders.length ? (
        <EmptyState
          icon={Receipt}
          title="No payments yet"
          description="Plans you buy or renew show up here, with the transfer content you used."
        />
      ) : (
        <Table
          data={orders}
          columns={columns}
          emptyMessage="No payments yet."
          initialState={{ sorting: [{ id: 'created', desc: true }] }}
        />
      )}
    </Card>
  );
}

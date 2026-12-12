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
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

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
        <h2 className="text-sm font-semibold">{t('billing.ordersCard.paymentWaiting')}</h2>
        <Tooltip.Root>
          <Tooltip.Trigger
            render={<span />}
            tabIndex={0}
            className="flex items-center gap-1.5 rounded-field font-mono text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-warning"
          >
            <Clock size={16} weight="bold" aria-hidden />
            <span className="sr-only">{t('billing.ordersCard.expiresIn')} </span>
            {countdown(order.expiresAt, now)}
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={6} className="z-50">
              <Tooltip.Popup className="max-w-64 rounded-field bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg">
                {t('billing.ordersCard.timeLeftToPayAfterThat')}
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      </header>

      <div className="my-auto py-5">
        <p className="text-sm text-warning">
          {t('billing.ordersCard.plannameTermmonthsMonths', {
            planName: order.planName,
            termMonths: order.termMonths,
          })}
          {kind && ` ${kind}`}
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
          {fmtVnd(order.amountVnd)}
        </p>
        <p className="mt-2 text-xs text-warning">
          {t('billing.ordersCard.transferContent')}{' '}
          <span className="font-mono">{order.paymentCode}</span>
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button className="btn-primary flex-1" onClick={onShow}>
          <QrCode size={18} className="mr-2" aria-hidden /> {t('billing.ordersCard.showQrCode')}
        </Button>
        <Button className="btn-ghost text-warning" onClick={onCancel}>
          {t('billing.ordersCard.cancel')}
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
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const now = useNow();
  const columns = useMemo(
    () => [
      column.accessor((order) => Date.parse(order.createdAt), {
        id: 'created',
        header: t('billing.ordersCard.date'),
        size: 130,
        cell: ({ row }) => <span className="text-sm">{fmtDate(row.original.createdAt)}</span>,
      }),
      column.accessor('planName', {
        header: t('billing.ordersCard.plan'),
        size: 140,
        cell: ({ row }) => (
          <span className="text-sm">
            <span className="font-semibold">{row.original.planName}</span>
            <span className="block text-xs opacity-60">
              {t('billing.ordersCard.termmonthsMonths', {
                termMonths: row.original.termMonths,
              })}
            </span>
          </span>
        ),
      }),
      column.accessor('amountVnd', {
        header: t('billing.ordersCard.amount'),
        size: 150,
        cell: ({ getValue }) => (
          <span className="text-sm font-medium tabular-nums">{fmtVnd(getValue())}</span>
        ),
      }),
      column.accessor('paymentCode', {
        header: t('billing.ordersCard.transferContent2'),
        size: 160,
        cell: ({ getValue }) => <span className="font-mono text-xs opacity-80">{getValue()}</span>,
      }),
      column.accessor((order) => orderStateAt(order, now), {
        id: 'state',
        header: t('billing.ordersCard.status'),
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
                {t('billing.ordersCard.viewQr')}
              </Button>
            </span>
          ) : null,
      }),
    ],
    [now, onOpen, t],
  );

  return (
    <Card
      title={t('billing.ordersCard.payments')}
      actions={
        orders?.length ? (
          <span className="text-sm opacity-60">
            {t('billing.ordersCard.records', { count: orders.length, n: orders.length })}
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
          title={t('billing.ordersCard.noPaymentsYet')}
          description={t('billing.ordersCard.plansYouBuyOrRenewShow')}
        />
      ) : (
        <Table
          data={orders}
          columns={columns}
          emptyMessage={t('billing.ordersCard.noPaymentsYet2')}
          initialState={{ sorting: [{ id: 'created', desc: true }] }}
        />
      )}
    </Card>
  );
}

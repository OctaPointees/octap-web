import { useMemo, useState, type MouseEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { PaymentTransferDto } from '@octap/internal-sdk';
import { Button, createColumnHelper, useExitValue } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  fmtMoment,
  fmtVnd,
  reasonLabel,
  refundable,
  TRANSFER_STATUS_LABELS,
  TRANSFER_STATUS_TONES,
} from '../domain';
import { useTransfers, useUnmatchedCount, type TransferFilter } from '../hooks';
import { BillingLayout, ControlGroup, FilterButton, PageTitle } from '../components/Bits';
import { TableCard, Right } from '@/components/shared/TableCard';
import { TransferActionDialogs, type TransferAction } from './TransferActions';
import { useOrganizations } from '../../observability/hooks';
import { openRow } from '../components/rows';
import { t as translate } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const FILTERS: Array<{ value: TransferFilter; label: string }> = [
  {
    value: 'UNMATCHED',
    get label() {
      return translate('billing.transfersPage.unmatched');
    },
  },
  {
    value: 'MATCHED',
    get label() {
      return translate('billing.transfersPage.matched');
    },
  },
  {
    value: 'REFUNDED',
    get label() {
      return translate('billing.transfersPage.refunded');
    },
  },
  {
    value: 'IGNORED',
    get label() {
      return translate('billing.transfersPage.ignored');
    },
  },
  {
    value: 'ALL',
    get label() {
      return translate('billing.transfersPage.all');
    },
  },
];

const column = createColumnHelper<PaymentTransferDto>();

/** An organization by name, once the list of organizations has loaded; its ID's start until then. */
function OrganizationName({ id }: { id: string }) {
  const organizations = useOrganizations();
  const name = organizations.data?.find((organization) => organization.id === id)?.name;
  return name ? (
    <span className="block truncate" title={name}>
      {name}
    </span>
  ) : (
    <span className="font-mono text-xs">{id.slice(0, 8)}</span>
  );
}

/**
 * Bank transfers SePay reported. Unmatched ones wait here for a System Admin: a wrong
 * code, too little, paid late, or not OctaP's at all.
 */
export function TransfersPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t: translate } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (FILTERS.find((f) => f.value === params.get('status'))?.value ??
    'UNMATCHED') as TransferFilter;
  const transfers = useTransfers(status);
  const unmatched = useUnmatchedCount();
  const [acting, setActing] = useState<{ transfer: PaymentTransferDto; action: TransferAction }>();
  // The dialog keeps its transfer while it closes.
  const lastActing = useExitValue(acting);
  const items = useMemo(
    () => transfers.data?.pages.flatMap((page) => page.items) ?? [],
    [transfers.data],
  );

  const columns = useMemo(() => {
    /** A row button: acts on its transfer without opening the row. */
    const act = (transfer: PaymentTransferDto, action: TransferAction) => (event: MouseEvent) => {
      event.stopPropagation();
      setActing({ transfer, action });
    };
    return [
      column.accessor('transactionAt', {
        header: translate('billing.transfersPage.received'),
        size: 120,
        cell: ({ getValue }) => <span className="text-sm">{fmtMoment(getValue())}</span>,
      }),
      column.accessor('amountVnd', {
        header: () => <Right>{translate('billing.transfersPage.amount')}</Right>,
        size: 120,
        cell: ({ row, getValue }) => (
          <Right
            className={cn('font-semibold', row.original.transferType === 'out' && 'opacity-60')}
          >
            {row.original.transferType === 'out' ? '−' : ''}
            {fmtVnd(getValue())}
          </Right>
        ),
      }),
      column.accessor('content', {
        header: translate('billing.transfersPage.transferContent'),
        size: 220,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0">
            <span className="inline-block max-w-full truncate rounded-field bg-base-200 px-2 py-1 align-middle font-mono text-sm">
              {getValue()}
            </span>
            {row.original.code && (
              <span className="mt-0.5 block text-xs opacity-60">
                {translate('billing.transfersPage.codeCode', {
                  code: row.original.code,
                })}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor('status', {
        header: translate('billing.transfersPage.status'),
        size: 140,
        cell: ({ row, getValue }) => (
          <span className="block">
            <span
              className={cn(
                'badge badge-soft border-current/25',
                TRANSFER_STATUS_TONES[getValue()],
              )}
            >
              {TRANSFER_STATUS_LABELS[getValue()]}
            </span>
            {row.original.reason && (
              <span className="mt-0.5 block truncate text-xs opacity-70">
                {reasonLabel(row.original.reason)}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((t) => t.organizationId ?? '', {
        id: 'organization',
        header: translate('billing.transfersPage.organization'),
        size: 150,
        cell: ({ getValue }) =>
          getValue() ? (
            <OrganizationName id={getValue()} />
          ) : (
            <span className="opacity-60">{translate('billing.transfersPage.unknown')}</span>
          ),
      }),
      column.display({
        id: 'actions',
        header: () => <Right>{translate('billing.transfersPage.actions')}</Right>,
        // Wide enough for Match order, Refund and Ignore side by side.
        size: 290,
        cell: ({ row }) => {
          const transfer = row.original;
          const unmatched = transfer.status === 'UNMATCHED';
          const canRefund = refundable(transfer) > 0;
          if (!unmatched && !canRefund) return null;
          return (
            <span className="flex justify-end gap-1.5">
              {unmatched && (
                <Button className="btn-primary btn-sm" onClick={act(transfer, 'pay')}>
                  {translate('billing.transfersPage.matchOrder')}
                </Button>
              )}
              {canRefund && (
                <Button
                  className="btn-sm border-base-300 bg-base-100 shadow-none"
                  onClick={act(transfer, 'refund')}
                >
                  {translate('billing.transfersPage.refund')}
                </Button>
              )}
              {unmatched && (
                <Button className="btn-ghost btn-sm" onClick={act(transfer, 'ignore')}>
                  {translate('billing.transfersPage.ignore')}
                </Button>
              )}
            </span>
          );
        },
      }),
    ];
  }, [translate]);

  return (
    <BillingLayout
      controls={
        <ControlGroup label={translate('billing.transfersPage.status')}>
          {FILTERS.map((filter) => {
            const active = status === filter.value;
            return (
              <FilterButton
                key={filter.value}
                active={active}
                onClick={() =>
                  setParams(filter.value === 'UNMATCHED' ? {} : { status: filter.value }, {
                    replace: true,
                  })
                }
              >
                {filter.label}
                {filter.value === 'UNMATCHED' && unmatched.count > 0 && (
                  <span
                    className={cn(
                      'badge badge-xs h-4.5 min-w-4.5 rounded-full px-1 font-bold',
                      active ? 'bg-base-100 text-primary' : 'badge-primary',
                    )}
                  >
                    {unmatched.count}
                    {unmatched.more ? '+' : ''}
                  </span>
                )}
              </FilterButton>
            );
          })}
        </ControlGroup>
      }
    >
      <PageTitle
        title={translate('billing.transfersPage.transfers')}
        description={translate('billing.transfersPage.moneySepaySawArriveUnmatchedTransfers')}
      />

      {transfers.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          {translate('billing.transfersPage.couldntLoadTransfers')}
          <Button className="btn-sm" onClick={() => void transfers.refetch()}>
            {translate('billing.transfersPage.retry')}
          </Button>
        </div>
      ) : !transfers.data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span
            className="loading loading-spinner loading-lg"
            aria-label={translate('billing.transfersPage.loading')}
          />
        </div>
      ) : (
        <TableCard
          data={items}
          columns={columns}
          emptyMessage={
            status === 'UNMATCHED'
              ? translate('billing.transfersPage.nothingWaitingEveryTransferWasMatched')
              : translate('billing.transfersPage.noTransfersHere')
          }
          rowProps={(row) =>
            openRow(() => navigate({ pathname: row.id, search: params.toString() }))
          }
          footer={
            transfers.hasNextPage && (
              <div className="flex justify-center">
                <Button
                  className="btn-sm"
                  loading={transfers.isFetchingNextPage}
                  onClick={() => void transfers.fetchNextPage()}
                >
                  {translate('billing.transfersPage.loadMore')}
                </Button>
              </div>
            )
          }
        />
      )}

      {lastActing && (
        <TransferActionDialogs
          key={lastActing.transfer.id}
          transfer={lastActing.transfer}
          action={acting?.action ?? null}
          onClose={() => setActing(undefined)}
        />
      )}
    </BillingLayout>
  );
}

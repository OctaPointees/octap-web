import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { PaymentTransferDto } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import {
  fmtMoment,
  fmtVnd,
  reasonLabel,
  TRANSFER_STATUS_LABELS,
  TRANSFER_STATUS_TONES,
} from '../domain';
import { useTransfers, type TransferFilter } from '../hooks';
import { PageTitle } from '../components/Bits';
import { openRow } from '../components/rows';

const FILTERS: Array<{ value: TransferFilter; label: string }> = [
  { value: 'UNMATCHED', label: 'Unmatched' },
  { value: 'MATCHED', label: 'Matched' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'IGNORED', label: 'Ignored' },
  { value: 'ALL', label: 'All' },
];

const column = createColumnHelper<PaymentTransferDto>();

/**
 * Bank transfers SePay reported (OCT-330). Unmatched ones wait here for a System Admin: a wrong
 * code, too little, paid late, or not OctaP's at all.
 */
export function TransfersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (FILTERS.find((f) => f.value === params.get('status'))?.value ??
    'UNMATCHED') as TransferFilter;
  const transfers = useTransfers(status);
  const items = useMemo(
    () => transfers.data?.pages.flatMap((page) => page.items) ?? [],
    [transfers.data],
  );

  const columns = useMemo(
    () => [
      column.accessor('transactionAt', {
        header: 'Received',
        size: 140,
        cell: ({ getValue }) => <span className="text-sm">{fmtMoment(getValue())}</span>,
      }),
      column.accessor('amountVnd', {
        header: 'Amount',
        size: 140,
        cell: ({ row, getValue }) => (
          <span
            className={cn(
              'text-sm tabular-nums',
              row.original.transferType === 'out' && 'opacity-60',
            )}
          >
            {row.original.transferType === 'out' ? '−' : ''}
            {fmtVnd(getValue())}
          </span>
        ),
      }),
      column.accessor('content', {
        header: 'Transfer content',
        size: 260,
        cell: ({ row, getValue }) => (
          <span className="block min-w-0 text-sm">
            <span className="block truncate font-mono">{getValue()}</span>
            {row.original.code && (
              <span className="block text-xs opacity-60">Code {row.original.code}</span>
            )}
          </span>
        ),
      }),
      column.accessor('status', {
        header: 'Status',
        size: 190,
        cell: ({ row, getValue }) => (
          <span className="block">
            <span className={cn('badge badge-soft badge-sm', TRANSFER_STATUS_TONES[getValue()])}>
              {TRANSFER_STATUS_LABELS[getValue()]}
            </span>
            {row.original.reason && (
              <span className="mt-0.5 block text-xs opacity-70">
                {reasonLabel(row.original.reason)}
              </span>
            )}
          </span>
        ),
      }),
      column.accessor((t) => t.organizationId ?? '', {
        id: 'organization',
        header: 'Organization',
        size: 150,
        cell: ({ getValue }) =>
          getValue() ? (
            <span className="font-mono text-xs">{getValue().slice(0, 8)}</span>
          ) : (
            <span className="opacity-40">Unknown</span>
          ),
      }),
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Transfers"
        description="Money SePay saw arrive. Unmatched transfers need you: pay the right order, record a refund, or set them aside."
      />
      <div role="tablist" className="tabs tabs-box w-fit">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            role="tab"
            aria-selected={status === filter.value}
            className={cn('tab', status === filter.value && 'tab-active')}
            onClick={() =>
              setParams(filter.value === 'UNMATCHED' ? {} : { status: filter.value }, {
                replace: true,
              })
            }
          >
            {filter.label}
          </button>
        ))}
      </div>

      {transfers.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          Couldn't load transfers.
          <Button className="btn-sm" onClick={() => void transfers.refetch()}>
            Retry
          </Button>
        </div>
      ) : !transfers.data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span className="loading loading-spinner loading-lg" aria-label="Loading" />
        </div>
      ) : (
        <>
          <Table
            data={items}
            columns={columns}
            emptyMessage={
              status === 'UNMATCHED'
                ? 'Nothing waiting: every transfer was matched or settled.'
                : 'No transfers here.'
            }
            rowProps={(row) => openRow(() => navigate(row.id))}
          />
          {transfers.hasNextPage && (
            <Button
              className="btn-sm mx-auto"
              loading={transfers.isFetchingNextPage}
              onClick={() => void transfers.fetchNextPage()}
            >
              Load more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

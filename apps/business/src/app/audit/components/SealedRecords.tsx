import { useMemo } from 'react';
import { ArrowRight, ShieldCheck } from 'phosphor-react';
import type { EvidencePeriodSummary } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { periodLabel, VERIFY_COMMAND } from '../domain/audit';
import { useSealedDays } from '../hooks/useAudit';
import { DayStatus } from './DayStatus';

const column = createColumnHelper<EvidencePeriodSummary>();

/** Tab 2: one row per day, newest first. A row opens the day. */
export function SealedRecords({
  onOpen,
  onHowTo,
}: {
  onOpen: (periodId: string) => void;
  onHowTo: () => void;
}) {
  const days = useSealedDays();
  const rows = days.data?.pages.flatMap((page) => page.items);
  const sealedThrough = days.data?.pages[0]?.sealedThrough;
  const columns = useMemo(
    () => [
      column.accessor('periodStart', {
        header: 'Day',
        size: 150,
        cell: ({ row }) => <span className="font-medium">{periodLabel(row.original)}</span>,
      }),
      column.accessor('ledgerCount', {
        header: 'Transactions',
        size: 120,
        cell: ({ getValue }) => <span className="tabular-nums">{fmtNumber(getValue())}</span>,
      }),
      column.accessor('auditCount', {
        header: 'Actions',
        size: 110,
        cell: ({ getValue }) => <span className="tabular-nums">{fmtNumber(getValue())}</span>,
      }),
      column.accessor('status', {
        header: 'Status',
        size: 170,
        cell: ({ row }) => <DayStatus day={row.original} />,
      }),
      column.display({
        id: 'open',
        header: '',
        size: 120,
        cell: ({ row }) => (
          <Button className="btn-ghost btn-xs" onClick={() => onOpen(row.original.id)}>
            Open <ArrowRight size={12} aria-hidden className="ml-1" />
          </Button>
        ),
      }),
    ],
    [onOpen],
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm opacity-70">
        Each day closes at midnight UTC and is sealed shortly after.
        {sealedThrough && ` Sealed up to ${fmtDateTime(sealedThrough)}.`} Your auditor checks a
        downloaded day with <code className="font-mono">{VERIFY_COMMAND} &lt;file&gt;</code>.{' '}
        <button type="button" className="link link-primary" onClick={onHowTo}>
          How it works
        </button>
      </p>
      {days.error ? (
        <ErrorState error={days.error} onRetry={() => void days.refetch()} />
      ) : !rows ? (
        <Loader variant="loading2" size="lg" block className="min-h-48" />
      ) : !rows.length ? (
        <Card>
          <EmptyState
            icon={ShieldCheck}
            title="Nothing sealed yet"
            description="Your first day is sealed shortly after it ends at midnight UTC."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table
            data={rows}
            columns={columns}
            emptyMessage="Nothing sealed yet."
            rowProps={(row) => ({
              tabIndex: 0,
              className: 'cursor-pointer hover:bg-primary/5 focus-visible:outline-primary',
              onClick: () => onOpen(row.id),
              onKeyDown: (event) => {
                if (event.key === 'Enter') onOpen(row.id);
              },
            })}
          />
          {days.hasNextPage && (
            <Button
              className="btn-sm self-center"
              loading={days.isFetchingNextPage}
              onClick={() => void days.fetchNextPage()}
            >
              Show earlier days
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

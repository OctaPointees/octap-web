import { useMemo } from 'react';
import { ArrowRight, DownloadSimple, ShieldCheck } from 'phosphor-react';
import type { EvidencePeriodSummary } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { periodLabel, VERIFY_COMMAND, VERIFY_HISTORY_COMMAND } from '../domain/audit';
import { useDownloadHistory, useSealedDays } from '../hooks/useAudit';
import { DayStatus } from './DayStatus';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<EvidencePeriodSummary>();

/** Tab 2: one row per day, newest first. A row opens the day. */
export function SealedRecords({
  onOpen,
  onHowTo,
}: {
  onOpen: (periodId: string) => void;
  onHowTo: () => void;
}) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const days = useSealedDays();
  const history = useDownloadHistory();
  const rows = days.data?.pages.flatMap((page) => page.items);
  const sealedThrough = days.data?.pages[0]?.sealedThrough;
  const columns = useMemo(
    () => [
      column.accessor('periodStart', {
        header: t('audit.sealedRecords.day'),
        size: 150,
        cell: ({ row }) => <span className="font-medium">{periodLabel(row.original)}</span>,
      }),
      column.accessor('ledgerCount', {
        header: t('audit.sealedRecords.transactions'),
        size: 120,
        cell: ({ getValue }) => <span className="tabular-nums">{fmtNumber(getValue())}</span>,
      }),
      column.accessor('voucherCount', {
        header: t('audit.sealedRecords.vouchers'),
        size: 110,
        cell: ({ getValue }) => {
          const count = getValue();
          return count === null ? (
            <span className="opacity-40" title={t('audit.sealedRecords.notCountedOnThisDay')}>
              —
            </span>
          ) : (
            <span className="tabular-nums">{fmtNumber(count)}</span>
          );
        },
      }),
      column.accessor('auditCount', {
        header: t('audit.sealedRecords.actions'),
        size: 110,
        cell: ({ getValue }) => <span className="tabular-nums">{fmtNumber(getValue())}</span>,
      }),
      column.accessor('status', {
        header: t('audit.sealedRecords.status'),
        size: 170,
        cell: ({ row }) => <DayStatus day={row.original} />,
      }),
      column.display({
        id: 'open',
        header: '',
        size: 120,
        cell: ({ row }) => (
          <Button className="btn-ghost btn-xs" onClick={() => onOpen(row.original.id)}>
            {t('audit.sealedRecords.open')} <ArrowRight size={12} aria-hidden className="ml-1" />
          </Button>
        ),
      }),
    ],
    [onOpen, t],
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm opacity-70">
        {t('audit.sealedRecords.eachDayClosesAtMidnightUtc')}
        {sealedThrough &&
          ` ${t('audit.sealedRecords.sealedUpTo', { at: fmtDateTime(sealedThrough) })}`}{' '}
        {t('audit.sealedRecords.yourAuditorChecksADownloadedDay')}{' '}
        <code className="font-mono">{VERIFY_COMMAND} &lt;file&gt;</code>.{' '}
        <button type="button" className="link link-primary" onClick={onHowTo}>
          {t('audit.sealedRecords.howItWorks')}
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
            title={t('audit.sealedRecords.nothingSealedYet')}
            description={t('audit.sealedRecords.yourFirstDayIsSealedShortly')}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm opacity-70">
              {t('audit.sealedRecords.toCheckEveryDayAtOnce')}{' '}
              <code className="font-mono">{VERIFY_HISTORY_COMMAND} &lt;file&gt;</code>.
            </p>
            <Button
              className="btn-outline btn-sm border-base-300"
              loading={history.isPending}
              onClick={() => history.mutate()}
            >
              <DownloadSimple size={16} className="mr-1.5" aria-hidden />{' '}
              {t('audit.sealedRecords.downloadFullHistory')}
            </Button>
          </div>
          {history.error && (
            <p role="alert" className="text-sm text-error">
              {history.error instanceof Error ? history.error.message : String(history.error)}
            </p>
          )}
          <Table
            data={rows}
            columns={columns}
            emptyMessage={t('audit.sealedRecords.nothingSealedYet2')}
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
              {t('audit.sealedRecords.showEarlierDays')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import { ArrowRight, CheckCircle, ShieldCheck } from 'phosphor-react';
import type { EvidencePeriodSummary } from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { periodLabel, type DriveOutcome } from '../domain/audit';
import { useAuditScope } from '../context/AuditScope';
import { useDriveCopy, useSealedDays } from '../hooks/useAudit';
import { DayStatus } from './DayStatus';
import { DriveCopy } from './DriveCopy';
import { RecordsCheck } from './RecordsCheck';
import { useTranslation } from 'react-i18next';

const column = createColumnHelper<EvidencePeriodSummary>();

/**
 * Tab 2: whether OctaP's daily check found any change, the Owner's own copy in Google Drive, then
 * one row per day, newest first. A row opens the day.
 */
export function SealedRecords({
  onOpen,
  onHowTo,
  driveOutcome,
  onDriveOutcomeSeen,
}: {
  onOpen: (periodId: string) => void;
  onHowTo: () => void;
  driveOutcome?: DriveOutcome | null;
  onDriveOutcomeSeen?: () => void;
}) {
  const { archived } = useAuditScope();
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const days = useSealedDays();
  const drive = useDriveCopy();
  const rows = days.data?.pages.flatMap((page) => page.items);
  const first = days.data?.pages[0];
  // The copy column means something only once a Drive has been connected.
  const copies = !!drive.data?.available && drive.data.state !== 'NOT_CONNECTED';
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
      ...(copies
        ? [
            column.accessor('driveSavedAt', {
              header: t('audit.sealedRecords.yourCopy'),
              size: 130,
              cell: ({ getValue }) => {
                const saved = getValue();
                return saved ? (
                  <span
                    className="inline-flex items-center gap-1 text-sm text-success"
                    title={fmtDateTime(saved)}
                  >
                    <CheckCircle size={14} weight="fill" aria-hidden />
                    {t('audit.sealedRecords.inDrive')}
                  </span>
                ) : (
                  <span className="opacity-40">—</span>
                );
              },
            }),
          ]
        : []),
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
    [onOpen, t, copies],
  );

  return (
    <div className="flex flex-col gap-4">
      {first && <RecordsCheck page={first} />}
      {!archived && (
        <DriveCopy
          outcome={driveOutcome ?? null}
          onOutcomeSeen={onDriveOutcomeSeen ?? (() => {})}
        />
      )}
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
          <p className="text-sm opacity-70">
            {t('audit.sealedRecords.eachDayClosesAtMidnightUtc')}{' '}
            <button type="button" className="link link-primary" onClick={onHowTo}>
              {t('audit.sealedRecords.howToCheckADay')}
            </button>
          </p>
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

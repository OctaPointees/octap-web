import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowClockwise, Path } from 'phosphor-react';
import type { ConsoleDispute } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { fmt } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';
import { cn } from '@octap/shared/utils';

import { TableCard } from '@/components/shared/TableCard';
import { ErrorState, Loading, RecordedNotice } from '../../observability/components/Bits';
import {
  daysSince,
  disputeKindLabel,
  disputeOutcome,
  disputeStatusLabel,
  disputeStatusTone,
  disputeTraceKey,
  partnerTracePath,
  type DisputeList,
} from '../trace';
import { usePartnerDisputes } from '../usePartnerTrace';

const column = createColumnHelper<ConsoleDispute>();

/**
 * The organization's disputes as OctaP sees them (`/partners/:id/disputes`), read only: what each
 * is about, whose it is, how it ended, and its Trace. The Owner and Business Developers answer them
 * on the console. Reading the list is recorded in the organization's audit log.
 */
export function PartnerDisputesTab({ organizationId }: { organizationId: string }) {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const [list, setList] = useState<DisputeList>('OPEN');
  const disputes = usePartnerDisputes(organizationId, list);

  const columns = useMemo(
    () => [
      column.accessor('status', {
        header: t('partners.disputes.statusHeader'),
        size: 120,
        cell: ({ getValue }) => (
          <span className={cn('badge badge-soft badge-sm', disputeStatusTone(getValue()))}>
            {disputeStatusLabel(getValue())}
          </span>
        ),
      }),
      column.accessor('createdAt', {
        header: t('partners.disputes.opened'),
        size: 150,
        cell: ({ row }) => {
          const dispute = row.original;
          const days = daysSince(dispute.createdAt);
          return (
            <div className="flex flex-col">
              <span className="tabular-nums">{fmt.date(dispute.createdAt)}</span>
              <span className="text-xs opacity-60">
                {dispute.status === 'OPEN'
                  ? days === 0
                    ? t('partners.disputes.openToday')
                    : t('partners.disputes.openForDays', { count: days })
                  : dispute.closedAt &&
                    t('partners.disputes.closedOn', { date: fmt.date(dispute.closedAt) })}
              </span>
            </div>
          );
        },
      }),
      column.accessor('kind', {
        header: t('partners.disputes.kind'),
        size: 180,
        cell: ({ getValue }) => disputeKindLabel(getValue()),
      }),
      column.accessor('memberName', {
        header: t('partners.disputes.member'),
        size: 180,
        cell: ({ row }) => (
          <Link
            className="link-hover link"
            to={`/partners/${organizationId}/members/${row.original.organizationEndUserId}`}
          >
            {row.original.memberName ?? (
              <span className="font-mono text-xs">{row.original.organizationEndUserId}</span>
            )}
          </Link>
        ),
      }),
      column.display({
        id: 'outcome',
        header: t('partners.disputes.outcome'),
        size: 260,
        cell: ({ row }) => {
          const dispute = row.original;
          const outcome = disputeOutcome(dispute);
          const note = dispute.status === 'REJECTED' ? dispute.rejectNote : dispute.resolveNote;
          if (!outcome) return <span className="opacity-50">—</span>;
          return (
            <div className="flex flex-col py-1 whitespace-normal">
              <span>{outcome}</span>
              {note && <span className="text-xs opacity-70">{note}</span>}
              {dispute.closedByName && (
                <span className="text-xs opacity-60">
                  {t('partners.disputes.by', { name: dispute.closedByName })}
                </span>
              )}
            </div>
          );
        },
      }),
      column.display({
        id: 'trace',
        size: 110,
        cell: ({ row }) => {
          const key = disputeTraceKey(row.original);
          if (!key) return null;
          return (
            <Link className="btn btn-ghost btn-xs" to={partnerTracePath(organizationId, key)}>
              <Path size={14} aria-hidden /> {t('partners.disputes.openInTrace')}
            </Link>
          );
        },
      }),
    ],
    [organizationId, t],
  );

  return (
    <div className="flex flex-col gap-3">
      <RecordedNotice>
        {t('partners.disputes.recorded')} <code>{t('partners.disputes.auditAction')}</code>
      </RecordedNotice>
      <div className="flex items-center justify-between gap-2">
        <div role="tablist" className="tabs tabs-box tabs-sm">
          {(['OPEN', 'CLOSED'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={list === value}
              className={cn('tab', list === value && 'tab-active')}
              onClick={() => setList(value)}
            >
              {value === 'OPEN' ? t('partners.disputes.open') : t('partners.disputes.closed')}
            </button>
          ))}
        </div>
        <Button
          icon={ArrowClockwise}
          className="btn-sm btn-ghost"
          loading={disputes.isFetching}
          onClick={() => void disputes.refetch()}
        >
          {t('partners.disputes.reload')}
        </Button>
      </div>
      {disputes.error ? (
        <ErrorState
          error={disputes.error}
          what={t('partners.disputes.theDisputes')}
          onRetry={() => void disputes.refetch()}
        />
      ) : !disputes.data ? (
        <Loading label={t('partners.disputes.loading')} />
      ) : (
        <TableCard
          data={disputes.data}
          columns={columns}
          emptyMessage={
            list === 'OPEN' ? t('partners.disputes.noOpen') : t('partners.disputes.noClosed')
          }
        />
      )}
    </div>
  );
}

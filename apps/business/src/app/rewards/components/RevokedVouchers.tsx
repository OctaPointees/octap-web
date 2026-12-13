import { useMemo } from 'react';
import { Prohibit } from 'phosphor-react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { createColumnHelper, Table } from '@octap/shared/components';
import { EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtDateTime } from '@/utils/format';
import type { Reward } from '../domain/draft';
import { useRevokedRewards } from '../hooks/useRewards';
import { usePeople } from '../hooks/usePeople';

const column = createColumnHelper<Reward>();

/**
 * The Revoked tab: vouchers the Owner took back before anyone held them, with when, who and why.
 * They can't come back, so this only reads; a row opens the voucher's own page.
 */
export function RevokedVouchers() {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const list = useRevokedRewards();
  const people = usePeople();
  const navigate = useNavigate();

  const columns = useMemo(
    () => [
      column.accessor('title', {
        header: t('rewards.revokedVouchers.voucher'),
        size: 260,
        cell: ({ row }) => (
          <span className="min-w-0">
            <span className="block truncate font-medium">{row.original.title}</span>
            <span className="block truncate font-mono text-xs opacity-55">{row.original.code}</span>
          </span>
        ),
      }),
      column.accessor((reward) => reward.revocation?.revokedAt ?? '', {
        id: 'revokedAt',
        header: t('rewards.revokedVouchers.revokedOn'),
        size: 170,
        cell: ({ getValue }) => (getValue() ? fmtDateTime(getValue()) : ''),
      }),
      column.accessor((reward) => people.actor(reward.revocation?.revokedBy)?.name ?? '', {
        id: 'revokedBy',
        header: t('rewards.revokedVouchers.revokedBy'),
        size: 180,
        cell: ({ row, getValue }) => {
          const who = people.actor(row.original.revocation?.revokedBy);
          return who ? (
            <span className="block truncate" title={who.detail ?? who.name}>
              {getValue()}
            </span>
          ) : (
            <span className="opacity-50">{t('rewards.revokedVouchers.unknownPerson')}</span>
          );
        },
      }),
      column.accessor((reward) => reward.revocation?.reason ?? '', {
        id: 'reason',
        header: t('rewards.revokedVouchers.reason'),
        size: 320,
        enableSorting: false,
        cell: ({ getValue }) => (
          <span className="line-clamp-2 whitespace-normal">{getValue()}</span>
        ),
      }),
    ],
    [people, t],
  );

  if (list.error) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  if (!list.data)
    return (
      <Loader
        variant="loading2"
        size="lg"
        label={t('rewards.revokedVouchers.loading')}
        block
        className="min-h-64"
      />
    );
  if (list.data.length === 0)
    return (
      <EmptyState
        icon={Prohibit}
        title={t('rewards.revokedVouchers.noneRevoked')}
        description={t('rewards.revokedVouchers.noneRevokedHint')}
      />
    );
  return (
    <Table
      className="animate-reveal"
      data={list.data}
      columns={columns}
      rowProps={(reward) => ({
        tabIndex: 0,
        className: 'cursor-pointer hover:bg-primary/5',
        onClick: () => void navigate(reward.id),
        onKeyDown: (event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            void navigate(reward.id);
          }
        },
      })}
    />
  );
}

import { useMemo, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowClockwise, ArrowLeft, Warning } from 'phosphor-react';
import type { LoyaltyTransactionDto } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { fmt } from '@octap/shared/i18n';
import { maskPhone } from '@octap/shared/utils';
import { useTranslation } from 'react-i18next';

import { Right, TableCard } from '@/components/shared/TableCard';
import {
  memberStatusLabel,
  transactionStatusLabel,
  transactionStatusTone,
  transactionTypeLabel,
} from '../members';
import { usePartnerMember, usePartnerMemberTransactions } from '../usePartnerMembers';
import { MembersRecordedNotice } from './PartnerMembersTable';

const column = createColumnHelper<LoyaltyTransactionDto>();

/** Core's message, or a plain fallback. */
const failureText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** One figure of the balance. */
function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-box border border-base-300 bg-base-100 px-4 py-3">
      <span className="text-xs opacity-70">{label}</span>
      <span className="text-xl font-semibold tabular-nums">{fmt.number(value)}</span>
    </div>
  );
}

/** One label and value of the member's details. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-base-300 py-2 text-sm last:border-0">
      <dt className="shrink-0 opacity-70">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

/**
 * One member, read only (`/partners/:id/members/:memberId`): their details, balance and points
 * history, as the organization's console shows them. Both reads are recorded in its audit log.
 */
export function PartnerMemberDetail({ organizationId }: { organizationId: string }) {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const { memberId = '' } = useParams<{ memberId: string }>();
  const member = usePartnerMember(organizationId, memberId);
  const history = usePartnerMemberTransactions(organizationId, memberId);
  const rows = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data],
  );
  const back = `/partners/${organizationId}/members`;

  const columns = useMemo(
    () => [
      column.accessor('createdAt', {
        header: t('partners.memberDetail.when'),
        size: 150,
        cell: ({ getValue }) => <span className="tabular-nums">{fmt.dateTime(getValue())}</span>,
      }),
      column.accessor('transactionType', {
        header: t('partners.memberDetail.type'),
        size: 130,
        cell: ({ getValue }) => transactionTypeLabel(getValue()),
      }),
      column.accessor((tx) => tx.pointsAmount ?? tx.estimatedPoints ?? null, {
        id: 'points',
        header: () => <Right>{t('partners.memberDetail.points')}</Right>,
        size: 110,
        cell: ({ getValue }) => {
          const value = getValue();
          return <Right>{value === null ? '—' : fmt.number(value)}</Right>;
        },
      }),
      column.accessor('status', {
        header: t('partners.memberDetail.status'),
        size: 150,
        cell: ({ getValue }) => (
          <span className={`badge badge-soft badge-sm ${transactionStatusTone(getValue())}`}>
            {transactionStatusLabel(getValue())}
          </span>
        ),
      }),
      column.accessor((tx) => tx.receiptReference ?? '', {
        id: 'order',
        header: t('partners.memberDetail.order'),
        size: 180,
        cell: ({ getValue }) =>
          getValue() ? (
            <span className="font-mono text-xs">{getValue()}</span>
          ) : (
            <span className="opacity-50">—</span>
          ),
      }),
    ],
    [t],
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={ArrowLeft} className="btn-ghost btn-sm" render={<Link to={back} />}>
          {t('partners.memberDetail.allMembers')}
        </Button>
      </div>
      <MembersRecordedNotice />

      {member.isPending ? (
        <div className="flex items-center gap-3 py-6 text-sm opacity-70">
          <span className="loading loading-spinner" />
          {t('partners.memberDetail.loading')}
        </div>
      ) : member.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="flex items-center gap-2 text-sm text-error">
            <Warning size={18} aria-hidden />
            {failureText(member.error, t('partners.memberDetail.loadFailed'))}
          </p>
          <Button
            icon={ArrowClockwise}
            className="btn-outline btn-sm"
            onClick={() => void member.refetch()}
          >
            {t('partners.memberDetail.retry')}
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold">
                {member.data.displayName || t('partners.members.unnamed')}
              </h2>
              <span
                className={
                  member.data.status === 'ACTIVE'
                    ? 'badge badge-success badge-soft'
                    : 'badge badge-warning badge-soft'
                }
              >
                {memberStatusLabel(member.data.status)}
              </span>
              {member.data.level && (
                <span className="badge badge-primary badge-soft">{member.data.level.name}</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Figure
                label={t('partners.memberDetail.balance')}
                value={member.data.balance.confirmedBalance}
              />
              <Figure
                label={t('partners.memberDetail.pending')}
                value={member.data.balance.pendingEarn}
              />
              <Figure
                label={t('partners.memberDetail.earned')}
                value={member.data.balance.lifetimeEarned}
              />
              <Figure
                label={t('partners.memberDetail.redeemed')}
                value={member.data.balance.lifetimeRedeemed}
              />
            </div>

            <h3 className="mt-2 text-base font-semibold">{t('partners.memberDetail.history')}</h3>
            {history.isPending ? (
              <div className="flex items-center gap-3 py-6 text-sm opacity-70">
                <span className="loading loading-spinner" />
                {t('partners.memberDetail.loadingHistory')}
              </div>
            ) : history.isError ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p className="flex items-center gap-2 text-sm text-error">
                  <Warning size={18} aria-hidden />
                  {failureText(history.error, t('partners.memberDetail.historyFailed'))}
                </p>
                <Button
                  icon={ArrowClockwise}
                  className="btn-outline btn-sm"
                  onClick={() => void history.refetch()}
                >
                  {t('partners.memberDetail.retry')}
                </Button>
              </div>
            ) : (
              <TableCard
                data={rows}
                columns={columns}
                emptyMessage={t('partners.memberDetail.noHistory')}
                footer={
                  history.hasNextPage && (
                    <div className="flex justify-center">
                      <Button
                        className="btn-sm"
                        loading={history.isFetchingNextPage}
                        onClick={() => void history.fetchNextPage()}
                      >
                        {t('partners.memberDetail.loadOlder')}
                      </Button>
                    </div>
                  )
                }
              />
            )}
          </div>

          <aside className="rounded-box border border-base-300 bg-base-100 px-4 py-2">
            <dl>
              <Fact label={t('partners.memberDetail.email')}>
                {member.data.email || <span className="opacity-50">—</span>}
              </Fact>
              <Fact label={t('partners.memberDetail.phone')}>
                {maskPhone(member.data.phoneNumber) ?? <span className="opacity-50">—</span>}
              </Fact>
              <Fact label={t('partners.memberDetail.joined')}>
                {fmt.date(member.data.joinedAt)}
              </Fact>
              <Fact label={t('partners.memberDetail.memberId')}>
                <span className="font-mono text-xs break-all">{member.data.id}</span>
              </Fact>
            </dl>
          </aside>
        </div>
      )}
    </section>
  );
}

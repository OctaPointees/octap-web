import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowClockwise, Info, MagnifyingGlass, UsersThree, Warning } from 'phosphor-react';
import type { MemberProfile } from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { fmt } from '@octap/shared/i18n';
import { maskPhone } from '@octap/shared/utils';
import { useTranslation } from 'react-i18next';

import { Select } from '@/components/shared/Select';
import { TableCard } from '@/components/shared/TableCard';
import { openRow } from '../../billing/components/rows';
import { memberFilters, memberStatusLabel } from '../members';
import { usePartnerMembers } from '../usePartnerMembers';

const column = createColumnHelper<MemberProfile>();

/** "Each view is recorded in the organization's audit log", above every members view. */
export function MembersRecordedNotice() {
  const { t } = useTranslation();
  return (
    <p className="flex items-center gap-2 text-sm opacity-70">
      <Info size={16} aria-hidden className="shrink-0" />
      {t('partners.members.recorded')}
    </p>
  );
}

/**
 * The organization's members, read only (`/partners/:id/members`): searched by Core, a page at a
 * time, a row opening the member and their points history. Each read is recorded in the
 * organization's audit log, so the search runs on Enter, not on every key.
 */
export function PartnerMembersTable({ organizationId }: { organizationId: string }) {
  // Rebuilds the memoized columns when the language changes.
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const filters = useMemo(() => memberFilters(search, status), [search, status]);
  const members = usePartnerMembers(organizationId, filters);
  const rows = useMemo(
    () => members.data?.pages.flatMap((page) => page.items) ?? [],
    [members.data],
  );

  const columns = useMemo(
    () => [
      column.accessor((member) => member.displayName ?? '', {
        id: 'member',
        header: t('partners.members.member'),
        size: 240,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col py-1">
            <span className="truncate font-medium">
              {row.original.displayName || t('partners.members.unnamed')}
            </span>
            <span className="font-mono text-xs opacity-60">{row.original.id.slice(0, 8)}</span>
          </div>
        ),
      }),
      column.accessor((member) => member.email ?? '', {
        id: 'contact',
        header: t('partners.members.contact'),
        size: 240,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col py-1">
            <span className="truncate">{row.original.email || t('partners.members.noEmail')}</span>
            <span className="text-xs opacity-60">
              {maskPhone(row.original.phoneNumber) ?? t('partners.members.noPhone')}
            </span>
          </div>
        ),
      }),
      column.accessor((member) => member.level?.name ?? '', {
        id: 'level',
        header: t('partners.members.level'),
        size: 140,
        cell: ({ getValue }) => getValue() || <span className="opacity-50">—</span>,
      }),
      column.accessor('status', {
        header: t('partners.members.status'),
        size: 120,
        cell: ({ getValue }) => (
          <span
            className={
              getValue() === 'ACTIVE'
                ? 'badge badge-success badge-soft badge-sm'
                : 'badge badge-warning badge-soft badge-sm'
            }
          >
            {memberStatusLabel(getValue())}
          </span>
        ),
      }),
      column.accessor('joinedAt', {
        header: t('partners.members.joined'),
        size: 140,
        cell: ({ getValue }) => <span className="tabular-nums">{fmt.date(getValue())}</span>,
      }),
    ],
    [t],
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <UsersThree size={22} aria-hidden />
        <h2 className="text-base font-semibold">{t('partners.members.title')}</h2>
        <Button
          icon={ArrowClockwise}
          className="btn-outline btn-sm ml-auto"
          loading={members.isFetching && !members.isFetchingNextPage}
          onClick={() => void members.refetch()}
        >
          {t('partners.members.reload')}
        </Button>
      </div>
      <MembersRecordedNotice />

      <div className="flex flex-wrap items-end gap-3">
        <form
          className="flex min-w-64 flex-1 items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(text);
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-xs font-medium opacity-70">{t('partners.members.search')}</span>
            <input
              className="input input-sm w-full"
              type="search"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                // Clearing the box shows everyone again.
                if (!event.target.value) setSearch('');
              }}
              placeholder={t('partners.members.searchPlaceholder')}
            />
          </label>
          <Button type="submit" icon={MagnifyingGlass} className="btn-sm btn-soft">
            {t('partners.members.find')}
          </Button>
        </form>
        <Select
          className="w-44"
          label={t('partners.members.status')}
          filterDefault=""
          value={status}
          options={[
            { value: '', label: t('partners.members.anyStatus') },
            { value: 'ACTIVE', label: memberStatusLabel('ACTIVE') },
            { value: 'BLOCKED', label: memberStatusLabel('BLOCKED') },
          ]}
          onChange={setStatus}
        />
      </div>

      {members.isPending ? (
        <div className="flex items-center gap-3 py-6 text-sm opacity-70">
          <span className="loading loading-spinner" />
          {t('partners.members.loading')}
        </div>
      ) : members.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="flex items-center gap-2 text-sm text-error">
            <Warning size={18} aria-hidden />
            {members.error instanceof Error && members.error.message
              ? members.error.message
              : t('partners.members.loadFailed')}
          </p>
          <Button
            icon={ArrowClockwise}
            className="btn-outline btn-sm"
            onClick={() => void members.refetch()}
          >
            {t('partners.members.retry')}
          </Button>
        </div>
      ) : (
        <TableCard
          data={rows}
          columns={columns}
          emptyMessage={
            filters.q || filters.status
              ? t('partners.members.noMatch')
              : t('partners.members.empty')
          }
          rowProps={(member) => openRow(() => navigate(member.id))}
          footer={
            rows.length > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="opacity-60">
                  {t('partners.members.shown', { count: rows.length, n: fmt.number(rows.length) })}
                </span>
                {members.hasNextPage && (
                  <Button
                    className="btn-sm"
                    loading={members.isFetchingNextPage}
                    onClick={() => void members.fetchNextPage()}
                  >
                    {t('partners.members.loadMore')}
                  </Button>
                )}
              </div>
            )
          }
        />
      )}
    </section>
  );
}

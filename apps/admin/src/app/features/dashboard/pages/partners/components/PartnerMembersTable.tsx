import { useState } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowClockwise, UsersThree, Warning } from 'phosphor-react';

import { Button } from '@octap/shared/components';
import { TableCard } from '@/components/shared/TableCard';
import { useAuth } from '@octap/shared/authentication';
import type { OctapClient } from '@octap/internal-sdk';
import { maskPhone } from '@octap/shared/utils';
import { dateFormat, t } from '@octap/shared/i18n';

type MembersListResponse = Awaited<ReturnType<OctapClient['console']['listMembers']>>;
type MembersListSuccess = Extract<MembersListResponse, { error: null }>;
type OrganizationMember = MembersListSuccess['data']['items'][number];

/** What each member status reads as. */
const MEMBER_STATUS_LABELS: Record<string, string> = {
  get ACTIVE() {
    return t('partners.partnerMembersTable.active');
  },
  get BLOCKED() {
    return t('partners.partnerMembersTable.blocked');
  },
};

export function PartnerMembersTable() {
  const { id: organizationId } = useParams<{ id: string }>();
  const { api: client } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const membersQuery = useQuery({
    queryKey: ['partners', 'members', organizationId],
    queryFn: async () => {
      if (!organizationId)
        throw new Error(t('partners.partnerMembersTable.organizationIdIsMissing'));

      const members: OrganizationMember[] = [];
      let cursor: string | undefined;

      do {
        const response = await client.console.listMembers({
          organizationId,
          limit: 100,
          cursor,
        });
        if (response.error) throw response.error;

        members.push(...(response.data.items ?? []));
        cursor = response.data.nextCursor ?? undefined;
      } while (cursor);

      return members;
    },
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
  });
  const normalizedSearchQuery = searchQuery.trim().toLocaleLowerCase();
  const members = (membersQuery.data ?? []).filter((member) =>
    [
      member.displayName,
      member.id,
      member.endUserId,
      member.email,
      member.phoneNumber,
      member.status,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase()
      .includes(normalizedSearchQuery),
  );

  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <UsersThree size={22} />
        <h2 className="text-base font-semibold">{t('partners.partnerMembersTable.members')}</h2>
        <div className="ml-auto flex flex-1 flex-wrap items-center justify-end gap-2">
          <input
            className="input input-bordered input-sm w-full max-w-xs"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('partners.partnerMembersTable.searchMembers')}
            aria-label={t('partners.partnerMembersTable.searchPartnerMembers')}
          />
          <Button
            icon={ArrowClockwise}
            className="btn-outline btn-sm"
            loading={membersQuery.isFetching}
            disabled={!organizationId}
            onClick={() => void membersQuery.refetch()}
          >
            {t('partners.partnerMembersTable.reload')}
          </Button>
        </div>
      </div>

      {!organizationId ? (
        <div className="flex items-center gap-2 py-4 text-sm text-error">
          <Warning size={20} />
          {t('partners.partnerMembersTable.organizationIdIsMissingFromThe')}
        </div>
      ) : membersQuery.isPending ? (
        <div className="flex items-center gap-3 py-6 text-sm text-base-content/70">
          <span className="loading loading-spinner" />
          {t('partners.partnerMembersTable.loadingPartnerMembers')}
        </div>
      ) : membersQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="text-sm text-error">
            {membersQuery.error instanceof Error
              ? membersQuery.error.message
              : t('partners.partnerMembersTable.couldNotLoadPartnerMembers')}
          </p>
          <Button
            icon={ArrowClockwise}
            className="btn-outline"
            onClick={() => void membersQuery.refetch()}
          >
            {t('partners.partnerMembersTable.retry')}
          </Button>
        </div>
      ) : (
        <TableCard<OrganizationMember>
          data={members}
          emptyMessage={t('partners.partnerMembersTable.noMembersFoundForThisOrganization')}
          columns={[
            {
              accessorKey: 'id',
              header: () => t('partners.partnerMembersTable.member'),
              cell: ({ row }) => (
                <div className="space-y-1 py-1">
                  <div className="font-semibold">
                    {row.original.displayName || t('partners.partnerMembersTable.unnamedMember')}
                  </div>
                  <div className="text-xs text-base-content/60">
                    {t('partners.partnerMembersTable.memberIdId', {
                      id: row.original.id,
                    })}
                  </div>
                </div>
              ),
            },
            {
              accessorKey: 'email',
              header: () => t('partners.partnerMembersTable.contact'),
              cell: ({ row }) => (
                <div className="space-y-1 py-1">
                  <div>{row.original.email || t('partners.partnerMembersTable.noEmail')}</div>
                  <div className="text-xs text-base-content/60">
                    {maskPhone(row.original.phoneNumber) ??
                      t('partners.partnerMembersTable.noPhoneNumber')}
                  </div>
                </div>
              ),
            },
            {
              accessorKey: 'status',
              header: () => t('partners.partnerMembersTable.status'),
              cell: ({ getValue }) => {
                const status = getValue<string>();
                const badgeClass = status === 'ACTIVE' ? 'badge-success' : 'badge-warning';
                return (
                  <span className={`badge ${badgeClass}`}>
                    {MEMBER_STATUS_LABELS[status] ?? status.toLowerCase().replaceAll('_', ' ')}
                  </span>
                );
              },
            },
            {
              accessorKey: 'joinedAt',
              header: () => t('partners.partnerMembersTable.joined'),
              cell: ({ getValue }) =>
                dateFormat({
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(getValue<string>())),
            },
          ]}
        />
      )}
    </section>
  );
}

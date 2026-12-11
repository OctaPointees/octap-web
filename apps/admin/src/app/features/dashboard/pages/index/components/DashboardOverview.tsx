import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { ArrowClockwise, Buildings, Clock, ListChecks, Warning } from 'phosphor-react';

import { Button } from '@octap/shared/components';
import { Table } from '@octap/shared/components';
import { useAuth } from '@octap/shared/authentication';

import type { OrganizationList } from '../../partners/types';
import type { ChangeRequest } from '../../requests/types';
import { useChangeRequests } from '../../requests/hooks';
import { requestTypeLabel } from '../../requests/labels';
import { requestsPath } from '../../requests/queue';
import { fmt, t } from '@octap/shared/i18n';

type OrganizationListSuccess = Extract<OrganizationList, { error: null }>;
type Organization = NonNullable<NonNullable<OrganizationList['data']>['items']>[number];

export function DashboardOverview() {
  const { api: client } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [lastLoadedAt, setLastLoadedAt] = useState(() => new Date());

  const organizationsQuery = useQuery({
    queryKey: ['partners', 'organizations'],
    queryFn: async (): Promise<OrganizationListSuccess> => {
      const items: Organization[] = [];
      let cursor: string | undefined;

      do {
        const response = await client.platform.listOrganizations({ limit: 100, cursor });
        if (response.error) throw response.error;
        items.push(...(response.data.items ?? []));
        cursor = response.data.nextCursor ?? undefined;
      } while (cursor);

      return { data: { items, nextCursor: null }, error: null } as OrganizationListSuccess;
    },
    staleTime: 5 * 60 * 1000,
  });

  const requestsQuery = useChangeRequests();

  const organizations = organizationsQuery.data?.data.items ?? [];
  const requests = requestsQuery.data ?? [];
  const pendingRequests = requests
    .filter((request) => request.status === 'PENDING')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const recentOrganizations = [...organizations]
    .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
    .slice(0, 5);
  const failedProvisioning = organizations.filter((organization) =>
    organization.provisioning?.status.toLowerCase().includes('fail'),
  );
  const isLoading = organizationsQuery.isPending || requestsQuery.isPending;
  const error = organizationsQuery.error ?? requestsQuery.error;

  const reload = async () => {
    const results = await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['partners', 'organizations'] }),
      queryClient.invalidateQueries({ queryKey: ['requests', 'change-requests'] }),
    ]);
    await Promise.all(results);
    setLastLoadedAt(new Date());
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 screen-wrapper place-center">
        <span className="loading loading-spinner" />
        {t('overview.dashboardOverview.loadingDashboardOverview')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4 screen-wrapper place-center">
        <Warning size={48} className="text-error" />
        <div className="text-center">
          <h1 className="font-bold">{t('overview.dashboardOverview.couldNotLoadDashboardData')}</h1>
          <p className="mt-1 text-sm text-base-content/70">
            {error instanceof Error
              ? error.message
              : t('overview.dashboardOverview.anUnexpectedErrorOccurred')}
          </p>
        </div>
        <Button icon={ArrowClockwise} className="btn-primary" onClick={() => void reload()}>
          {t('overview.dashboardOverview.retry')}
        </Button>
      </div>
    );
  }

  const activeOrganizations = organizations.filter(
    (organization) => organization.status === 'ACTIVE',
  );
  const awaitingApproval = organizations.filter(
    (organization) => organization.status === 'PENDING_APPROVAL',
  );

  return (
    <div className="flex flex-col gap-4 p-4 overflow-y-auto screen-wrapper xl:flex-row">
      <main className="flex-1 min-w-0 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{t('overview.dashboardOverview.dashboard')}</h1>
            <p className="text-sm text-base-content/60">
              {t('overview.dashboardOverview.organizationHealthAndChangeRequestsThat')}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-base-content/60">
              {t('overview.dashboardOverview.updatedLastloadedat', {
                lastLoadedAt: formatDistanceToNow(lastLoadedAt, { addSuffix: true }),
              })}
            </span>
            <Button
              icon={ArrowClockwise}
              loading={organizationsQuery.isFetching || requestsQuery.isFetching}
              onClick={() => void reload()}
            >
              {t('overview.dashboardOverview.reload')}
            </Button>
          </div>
        </header>

        <section
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          aria-label={t('overview.dashboardOverview.platformOverview')}
        >
          <OverviewCard
            title={t('overview.dashboardOverview.organizations')}
            value={organizations.length}
            icon={Buildings}
          />
          <OverviewCard
            title={t('overview.dashboardOverview.activeOrganizations')}
            value={activeOrganizations.length}
            icon={Buildings}
            tone="success"
          />
          <OverviewCard
            title={t('overview.dashboardOverview.awaitingApproval')}
            value={awaitingApproval.length}
            icon={Clock}
            tone="warning"
          />
          <OverviewCard
            title={t('overview.dashboardOverview.pendingChangeRequests')}
            value={pendingRequests.length}
            icon={ListChecks}
            tone="warning"
          />
        </section>

        {failedProvisioning.length > 0 && (
          <section className="alert alert-error" role="status">
            <Warning size={22} />
            <div>
              <div className="font-semibold">
                {t('overview.dashboardOverview.lengthProvisioningIssueS', {
                  length: failedProvisioning.length,
                })}
              </div>
              <div className="text-sm">
                {t('overview.dashboardOverview.reviewOrganizationsWithFailedProvisionin')}
              </div>
            </div>
            <Link className="ml-auto link" to="/partners">
              {t('overview.dashboardOverview.viewPartners')}
            </Link>
          </section>
        )}

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  {t('overview.dashboardOverview.requestsAwaitingReview')}
                </h2>
                <p className="text-sm text-base-content/60">
                  {t('overview.dashboardOverview.oldestPendingRequestsFirst')}
                </p>
              </div>
              <Link className="btn btn-sm btn-outline" to={requestsPath()}>
                {t('overview.dashboardOverview.reviewQueue')}
              </Link>
            </div>
            <Table<ChangeRequest>
              data={pendingRequests.slice(0, 6)}
              // A row opens that request's review in the queue.
              rowProps={(request) => ({
                tabIndex: 0,
                className: 'cursor-pointer hover:bg-primary/5',
                onClick: () => navigate(requestsPath({ id: request.id })),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(requestsPath({ id: request.id }));
                  }
                },
              })}
              emptyMessage={t('overview.dashboardOverview.noChangeRequestsAreWaitingFor')}
              columns={[
                {
                  accessorKey: 'requestType',
                  header: () => t('overview.dashboardOverview.request'),
                  cell: ({ row }) => (
                    <div className="py-1 space-y-1">
                      <div className="font-semibold">
                        {requestTypeLabel(row.original.requestType)}
                      </div>
                      <div className="text-xs text-base-content/60">
                        {row.original.organizationName ||
                          t('overview.dashboardOverview.organizationNotAssigned')}
                      </div>
                    </div>
                  ),
                },
                {
                  accessorKey: 'requesterEmail',
                  header: () => t('overview.dashboardOverview.requestedBy'),
                  cell: ({ row }) => row.original.initialOwnerName || row.original.requesterEmail,
                },
                {
                  accessorKey: 'createdAt',
                  header: () => t('overview.dashboardOverview.submitted'),
                  cell: ({ getValue }) => format(new Date(getValue<string>()), 'dd/MM/yyyy'),
                },
              ]}
            />
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  {t('overview.dashboardOverview.recentlyAddedOrganizations')}
                </h2>
                <p className="text-sm text-base-content/60">
                  {t('overview.dashboardOverview.latestOrganizationsAcrossThePlatform')}
                </p>
              </div>
              <Link className="btn btn-sm btn-outline" to="/partners">
                {t('overview.dashboardOverview.allPartners')}
              </Link>
            </div>
            <Table<Organization>
              data={recentOrganizations}
              emptyMessage={t('overview.dashboardOverview.noOrganizationsFound')}
              columns={[
                {
                  accessorKey: 'name',
                  header: () => t('overview.dashboardOverview.organization'),
                  cell: ({ row }) => (
                    <div>
                      <Link
                        className="font-bold text-primary hover:underline"
                        to={`/partners/${row.original.id}`}
                      >
                        {row.original.name}
                      </Link>
                      <div>
                        {row.original.representativeName ??
                          t('overview.dashboardOverview.selfRepresnted')}
                      </div>
                      <div className="mt-2 text-xs opacity-65">
                        <div>
                          {t('overview.dashboardOverview.createdCreatedatAgo', {
                            createdAt: formatDistanceToNow(row.original.createdAt),
                          })}
                        </div>
                        <div>{row.original.id}</div>
                      </div>
                    </div>
                  ),
                },
                {
                  accessorKey: 'status',
                  header: () => t('overview.dashboardOverview.status'),
                  cell: ({ getValue }) => {
                    const status = getValue<string>();
                    const color =
                      status === 'ACTIVE'
                        ? 'badge-success'
                        : status === 'PENDING_APPROVAL'
                          ? 'badge-warning'
                          : 'badge-ghost';

                    return (
                      <div className={`w-full badge capitalize ${color}`}>
                        {status.toLowerCase().replaceAll('_', ' ')}
                      </div>
                    );
                  },
                  size: 50,
                  enableColumnFilter: true,
                },
              ]}
            />
          </section>
        </div>
      </main>
    </div>
  );
}

function OverviewCard({
  title,
  value,
  icon: Icon,
  tone = 'primary',
}: {
  title: string;
  value: number;
  icon: typeof Buildings;
  tone?: 'primary' | 'success' | 'warning';
}) {
  const toneClass = {
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
  }[tone];

  return (
    <article className="p-4 border rounded-box border-base-300 bg-base-100">
      <div className="text-sm text-base-content/60">{title}</div>
      <div className={`mt-2 flex items-center justify-between ${toneClass}`}>
        <div className="text-3xl font-bold">{fmt.number(value)}</div>
        <Icon size={32} weight="fill" aria-hidden="true" />
      </div>
    </article>
  );
}

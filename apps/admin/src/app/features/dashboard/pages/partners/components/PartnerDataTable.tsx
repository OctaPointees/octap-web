import { useNavigate } from 'react-router';

import { ArrowClockwise, Copy, Warning } from 'phosphor-react';

import { Button } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';

import type { ColumnDef } from '@tanstack/react-table';

import { Right, TableCard } from '@/components/shared/TableCard';

import { openRow } from '../../billing/components/rows';
import { usePartnersData } from '../PartnersDataContext';
import {
  ORGANIZATION_STATUS_BADGES,
  TONE_BADGES,
  type OrganizationList,
  type Tone,
  daysSince,
  STALLED_DISPUTE_DAYS,
} from '../types';
import { dateFormat, fmt, numberFormat, t } from '@octap/shared/i18n';

type Organization = NonNullable<
  NonNullable<Extract<OrganizationList, { error: null }>['data']>['items']
>[number];

const PAGE_SIZE = 25;

const day = (iso: string) =>
  dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
const shortDay = (iso: string) =>
  dateFormat({ day: 'numeric', month: 'short' }).format(new Date(iso));
/** Points, or a dash when Core left the figure out (programs set up before it sent one). */
const points = (value: number | null | undefined) =>
  t('common.pts', { n: typeof value === 'number' ? fmt.number(value) : '—' });
/** A long on-chain id with its middle left out: 0x7d3f…a9c1. */
const shortId = (id: string) => (id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id);

export function PartnerDataTable() {
  const navigate = useNavigate();
  const {
    orgs,
    timestamp,
    reload,
    searchQuery,
    statusFilter,
    isCompact,
    hiddenColumns,
    page,
    setPage,
  } = usePartnersData();

  if (orgs === 0) {
    return (
      <div className="flex-1 w-auto flex flex-col place-center gap-4">
        <span className="loading loading-spinner"></span>
        {t('partners.partnerDataTable.loadingPartnerOrganizations')}
      </div>
    );
  }

  if (orgs.error) {
    return (
      <div className="flex-1 w-auto flex flex-col place-center gap-6">
        <Warning size={60} />

        <div className="text-center">
          <div className="font-bold">
            {t('partners.partnerDataTable.anErrorHasOccuredWhileFetching')}
          </div>
          <div>
            {t('partners.partnerDataTable.timestampTimestamp', {
              timestamp: fmt.dateTime(timestamp),
            })}
          </div>
        </div>

        <div className="*:min-w-40 flex gap-2">
          <Button icon={ArrowClockwise} className="btn-primary" onClick={reload}>
            {t('partners.partnerDataTable.retry')}
          </Button>
          <Button
            icon={Copy}
            onClick={() => void navigator.clipboard.writeText(JSON.stringify(orgs.error, null, 2))}
          >
            {t('partners.partnerDataTable.copyContent')}
          </Button>
        </div>

        <textarea
          readOnly
          className="w-1/2 h-1/2 min-h-32 textarea textarea-error font-mono"
          value={JSON.stringify(orgs.error, null, 4)}
        />
      </div>
    );
  }

  const normalizedQuery = searchQuery.toLocaleLowerCase();
  const items = (orgs.data.items ?? [])
    .filter((organization) => {
      const matchesStatus = !statusFilter || organization.status === statusFilter;
      const searchableText = [
        organization.name,
        organization.id,
        organization.slug,
        organization.legalName,
        organization.taxId,
        organization.representativeName,
        organization.organizationType,
        organization.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase();

      return matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
    })
    // Newest first, across every page.
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // A search or filter can leave fewer pages than the one shown.
  const lastPage = Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1);
  const shownPage = Math.min(page, lastPage);
  const first = shownPage * PAGE_SIZE;
  const pageItems = items.slice(first, first + PAGE_SIZE);

  const columns: Array<ColumnDef<Organization> & { name: string }> = [
    {
      accessorKey: 'name',
      name: t('partners.partnerDataTable.organization'),
      header: () => t('partners.partnerDataTable.organization'),
      size: 240,
      cell: ({ row }) => <OrganizationCell organization={row.original} compact={isCompact} />,
    },
    {
      accessorKey: 'legalName',
      name: t('partners.partnerDataTable.companyInformation'),
      header: () => t('partners.partnerDataTable.companyInformation'),
      size: 250,
      cell: ({ row }) => <CompanyCell organization={row.original} compact={isCompact} />,
    },
    {
      accessorKey: 'createdAt',
      name: t('partners.partnerDataTable.created'),
      header: () => t('partners.partnerDataTable.created'),
      size: 120,
      cell: ({ getValue }) => <span className="text-sm">{day(getValue<string>())}</span>,
    },
    {
      accessorKey: 'programStatus',
      name: t('partners.partnerDataTable.programProvisioning'),
      header: () => t('partners.partnerDataTable.programProvisioning'),
      size: 340,
      cell: ({ row }) => <ProgramCell organization={row.original} compact={isCompact} />,
    },
    {
      id: 'openDisputes',
      name: t('partners.partnerDataTable.openDisputes'),
      header: () => t('partners.partnerDataTable.openDisputes'),
      size: 150,
      cell: ({ row }) => <DisputesCell organization={row.original} />,
    },
    {
      accessorKey: 'status',
      name: t('partners.partnerDataTable.status'),
      header: () => <Right>{t('partners.partnerDataTable.status')}</Right>,
      size: 150,
      cell: ({ getValue }) => (
        <Right>
          <StatusBadge status={getValue<Organization['status']>()} />
        </Right>
      ),
    },
  ];

  return (
    <div className="flex-1 w-auto min-w-0">
      <TableCard
        className="[&_tbody_td]:align-top"
        data={pageItems}
        columns={columns.filter((column) => !hiddenColumns.has(column.name))}
        emptyMessage={t('partners.partnerDataTable.noOrganizationsFound')}
        rowProps={(item) => ({
          ...openRow(() => navigate('/partners/' + item.id)),
          className: 'hover:bg-base-200 active:bg-base-300 cursor-pointer',
        })}
        footer={
          <div className="flex items-center justify-between text-sm">
            <span className="opacity-60">
              {items.length
                ? t('partners.partnerDataTable.organizationsRange', {
                    from: first + 1,
                    to: first + pageItems.length,
                    total: fmt.number(items.length),
                  })
                : t('partners.partnerDataTable.noOrganizations')}
            </span>
            <div className="flex gap-2">
              <Button
                className="btn-sm"
                disabled={shownPage === 0}
                onClick={() => setPage(shownPage - 1)}
              >
                {t('partners.partnerDataTable.previous')}
              </Button>
              <Button
                className="btn-sm"
                disabled={shownPage >= lastPage}
                onClick={() => setPage(shownPage + 1)}
              >
                {t('partners.partnerDataTable.next')}
              </Button>
            </div>
          </div>
        }
      />
    </div>
  );
}

/** Tints for the initials, picked by name so an organization keeps its colour. */
const AVATAR_TONES = [
  'bg-primary/10 text-primary',
  'bg-info/10 text-info',
  'bg-success/10 text-success',
  'bg-warning/10 text-warning',
  'bg-error/10 text-error',
  'bg-base-200 text-base-content/70',
];

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toLocaleUpperCase();
}

function Avatar({ organization }: { organization: Organization }) {
  if (organization.logoUrl)
    return (
      <img
        src={organization.logoUrl}
        alt=""
        className="size-9 shrink-0 rounded-field border border-base-300 object-cover"
      />
    );
  const hash = [...organization.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-field text-sm font-semibold',
        AVATAR_TONES[hash % AVATAR_TONES.length],
      )}
    >
      {initials(organization.name)}
    </span>
  );
}

function OrganizationCell({
  organization,
  compact,
}: {
  organization: Organization;
  compact: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar organization={organization} />
      <div className="min-w-0">
        <div className="truncate font-semibold">{organization.name}</div>
        {!compact && (
          <div className="truncate font-mono text-xs text-base-content/60">{organization.slug}</div>
        )}
      </div>
    </div>
  );
}

const TYPE_LABELS = {
  get COMPANY() {
    return t('partners.partnerDataTable.company');
  },
  get INDIVIDUAL_HOUSEHOLD() {
    return t('partners.partnerDataTable.household');
  },
} as const;

function CompanyCell({ organization, compact }: { organization: Organization; compact: boolean }) {
  const { organizationType, legalName, taxId, representativeName } = organization;
  if (!organizationType && !legalName)
    return (
      <div className="min-w-0 whitespace-normal">
        <div className="text-base-content/60">{t('partners.partnerDataTable.notSetYet')}</div>
        {!compact && (
          <div className="text-xs text-base-content/60">
            {t('partners.partnerDataTable.awaitingLegalIdentitySubmission')}
          </div>
        )}
      </div>
    );

  const details = legalName
    ? [
        organizationType && TYPE_LABELS[organizationType],
        taxId &&
          t('partners.partnerDataTable.taxTaxid', {
            taxId: taxId,
          }),
        representativeName,
      ]
    : [
        organizationType && TYPE_LABELS[organizationType],
        t('partners.partnerDataTable.legalNamePending'),
      ];
  return (
    <div className="min-w-0 whitespace-normal">
      <div className="truncate">
        {legalName ?? representativeName ?? t('partners.partnerDataTable.unnamed')}
      </div>
      {!compact && (
        <div className="text-xs text-base-content/60">{details.filter(Boolean).join(' · ')}</div>
      )}
    </div>
  );
}

const SETUP_LABELS: Record<string, { label: string; tone: Tone }> = {
  PENDING: {
    get label() {
      return t('partners.partnerDataTable.provisioningPending');
    },

    tone: 'info',
  },
  PROCESSING: {
    get label() {
      return t('partners.partnerDataTable.provisioningProcessing');
    },

    tone: 'info',
  },
  FAILED: {
    get label() {
      return t('partners.partnerDataTable.provisioningFailed');
    },

    tone: 'error',
  },
  UNKNOWN: {
    get label() {
      return t('partners.partnerDataTable.provisioningUnknown');
    },

    tone: 'warning',
  },
};

/** The program's state as one badge: set-up trouble first, then whether it runs. */
function programBadge(organization: Organization): { label: string; tone: Tone } {
  const setup = organization.provisioning?.status;
  if (organization.programStatus !== 'ACTIVE' && organization.programStatus !== 'PAUSED') {
    if (setup && SETUP_LABELS[setup]) return SETUP_LABELS[setup];
  }
  switch (organization.programStatus) {
    case 'ACTIVE':
      return { label: t('partners.partnerDataTable.programActive'), tone: 'success' };
    case 'PAUSED':
      return { label: t('partners.partnerDataTable.programPaused'), tone: 'warning' };
    case 'PROVISIONING':
      return { label: t('partners.partnerDataTable.provisioning'), tone: 'info' };
    default:
      return {
        label: organization.programStatus ?? t('partners.partnerDataTable.unknown'),
        tone: 'neutral',
      };
  }
}

function ProgramCell({ organization, compact }: { organization: Organization; compact: boolean }) {
  const { program, provisioning, programControlId } = organization;
  if (!program && !organization.programStatus)
    return (
      <span className="text-sm text-base-content/60">
        {organization.status === 'ARCHIVED'
          ? t('partners.partnerDataTable.noProgram')
          : t('partners.partnerDataTable.noProgramConfiguredYet')}
      </span>
    );

  const badge = programBadge(organization);
  const terms = program && [
    t('partners.partnerDataTable.percentEarn', {
      rate: numberFormat({ maximumFractionDigits: 2 }).format(program.earnBps / 100),
    }),
    program.expiryMonths != null
      ? t('partners.partnerDataTable.nMonths', { n: program.expiryMonths })
      : program.expiryDays != null
        ? t('partners.partnerDataTable.nDays', { n: program.expiryDays })
        : t('partners.partnerDataTable.noExpiry'),
    program.policyVersion > 1 && `v${program.policyVersion}`,
  ];
  const setup = provisioning?.status;
  const running =
    organization.programStatus === 'ACTIVE' || organization.programStatus === 'PAUSED';

  let detail: React.ReactNode = null;
  if (!running && (setup === 'FAILED' || setup === 'UNKNOWN') && provisioning?.errorMessage)
    detail = (
      <span className={setup === 'FAILED' ? 'text-error' : 'text-warning'}>
        {provisioning.errorMessage}
      </span>
    );
  else if (running && program)
    detail = [
      programControlId && <span className="font-mono">{shortId(programControlId)}</span>,
      t('partners.partnerDataTable.capBudgetcap', {
        budgetCap: points(program.budgetCap),
      }),
      setup === 'SUBMITTED' &&
        organization.programStatus === 'ACTIVE' &&
        t('partners.partnerDataTable.submitted'),
    ]
      .filter(Boolean)
      .map((part, index) => (
        <span key={index}>
          {index > 0 && ' · '}
          {part}
        </span>
      ));
  else if (program && setup === 'PENDING')
    detail = t('partners.partnerDataTable.capBudgetcapQueuedUpdatedat', {
      budgetCap: points(program.budgetCap),
      updatedAt: shortDay(provisioning!.updatedAt),
    });
  else if (program)
    detail = provisioning
      ? t('partners.partnerDataTable.budgetInitialbudgetUpdated', {
          initialBudget: points(program.initialBudget),
          updatedAt: shortDay(provisioning.updatedAt),
        })
      : t('partners.partnerDataTable.budgetInitialbudget', {
          initialBudget: points(program.initialBudget),
        });

  return (
    <div className="flex min-w-0 flex-col gap-1 whitespace-normal">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn('badge badge-sm font-semibold', TONE_BADGES[badge.tone])}>
          {badge.label}
        </span>
        {terms && <span className="text-sm tabular-nums">{terms.filter(Boolean).join(' · ')}</span>}
      </div>
      {!compact && detail && (
        <div className="text-xs text-base-content/60 tabular-nums">{detail}</div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Organization['status'] }) {
  const badge = ORGANIZATION_STATUS_BADGES[status] ?? { label: status, tone: 'neutral' as const };
  return (
    <span className={cn('badge badge-sm font-semibold', TONE_BADGES[badge.tone])}>
      {badge.label}
    </span>
  );
}

/**
 * The business's members' disputes still open, and how long the oldest has waited, so a System Admin
 * sees one that leaves them unanswered. Read-only: OctaP never answers a dispute for a business.
 */
function DisputesCell({ organization }: { organization: Organization }) {
  const open = (organization as { openDisputes?: { count: number; oldestOpenedAt: string | null } })
    .openDisputes;
  // Unknown (a Core without the count) is not zero.
  if (!open) return <span className="text-sm opacity-60">—</span>;
  if (open.count === 0)
    return (
      <span className="text-sm opacity-60">{t('partners.partnerDataTable.noOpenDisputes')}</span>
    );
  const days = open.oldestOpenedAt ? daysSince(open.oldestOpenedAt) : 0;
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <span className="font-medium">
        {t('partners.partnerDataTable.openDisputeCount', { count: open.count })}
      </span>
      <span className={days >= STALLED_DISPUTE_DAYS ? 'text-warning' : 'opacity-60'}>
        {t('partners.partnerDataTable.oldestOpenFor', { count: days })}
      </span>
    </div>
  );
}

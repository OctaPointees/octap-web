import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type {
  LicenseTier,
  PlatformLicenseListItem,
  PlatformLicensesListParams,
} from '@octap/internal-sdk';
import { Button, createColumnHelper } from '@octap/shared/components';
import { Select } from '@/components/shared/Select';
import { cn } from '@octap/shared/utils';
import {
  fmtDay,
  fmtNumber,
  LIMIT_KEYS,
  LIMIT_SHORT,
  TIER_LABELS,
  TIERS,
  usageTone,
} from '../domain';
import { useLicenses } from '../hooks';
import {
  BillingLayout,
  ControlGroup,
  FilterButton,
  LicenseStateBadge,
  PageTitle,
} from '../components/Bits';
import { TableCard, Right } from '@/components/shared/TableCard';
import { openRow } from '../components/rows';
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

const PAGE_SIZE = 50;
/** An active license this close to its end is worth a look. */
const ENDING_SOON_DAYS = 30;

/**
 * The questions a System Admin asks of the list, as one click each, with what an empty answer
 * says. `value` names the preset in the URL (`?show=`).
 */
const PRESETS: Array<{
  value: string;
  label: string;
  empty: string;
  params: PlatformLicensesListParams;
}> = [
  {
    value: 'all',
    get label() {
      return t('billing.licensesPage.all');
    },
    get empty() {
      return t('billing.licensesPage.noOrganizationMatchesTheseFilters');
    },
    params: {},
  },
  {
    value: 'ending',
    get label() {
      return t('billing.licensesPage.endingIn30Days');
    },
    get empty() {
      return t('billing.licensesPage.emptyEnding');
    },
    params: { state: 'ACTIVE', expiresWithinDays: 30 },
  },
  {
    value: 'grace',
    get label() {
      return t('billing.licensesPage.inGrace');
    },
    get empty() {
      return t('billing.licensesPage.emptyGrace');
    },
    params: { state: 'GRACE' },
  },
  {
    value: 'expired',
    get label() {
      return t('billing.licensesPage.expired');
    },
    get empty() {
      return t('billing.licensesPage.emptyExpired');
    },
    params: { state: 'EXPIRED' },
  },
  {
    value: 'over80',
    get label() {
      return t('billing.licensesPage.over80');
    },
    get empty() {
      return t('billing.licensesPage.emptyOver80');
    },
    params: { minUsagePercent: 80, sort: 'usage' },
  },
  {
    value: 'none',
    get label() {
      return t('billing.licensesPage.noLicense');
    },
    get empty() {
      return t('billing.licensesPage.emptyNoLicense');
    },
    params: { state: 'NONE' },
  },
];

const SORTS = ['daysLeft', 'usage'] as const;

const column = createColumnHelper<PlatformLicenseListItem>();

/** The limit behind an organization's highest usage, with its percent. */
function peakOf(item: PlatformLicenseListItem) {
  const peak = LIMIT_KEYS.map((key) => ({ key, ...item.usage[key] }))
    .filter((u) => u.percent !== null)
    .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
  return peak ?? null;
}

/**
 * Every organization's license and usage: who is ending, in grace, expired, or close to a limit.
 * Filters and sorting are Core's, so they cover every page, not only the one shown. The preset,
 * tier, sort and page live in the URL (`?show=&tier=&sort=&page=`), so Back from a license finds
 * them as they were.
 */
export function LicensesPage() {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const preset = PRESETS.find((option) => option.value === search.get('show')) ?? PRESETS[0];
  const tier = (TIERS as readonly string[]).includes(search.get('tier') ?? '')
    ? (search.get('tier') as LicenseTier)
    : undefined;
  const sort = SORTS.find((option) => option === search.get('sort'));
  const page = Math.max(1, Number.parseInt(search.get('page') ?? '', 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const params: PlatformLicensesListParams = {
    ...preset.params,
    ...(tier && { tier }),
    ...(sort && { sort }),
  };
  const licenses = useLicenses({ ...params, limit: PAGE_SIZE, offset });
  /** Changes part of the URL; a filter change goes back to the first page. */
  const update = (patch: Record<string, string | undefined>) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        if (!('page' in patch)) next.delete('page');
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const setPage = (next: number) => update({ page: next > 1 ? String(next) : undefined });

  const columns = useMemo(
    () => [
      column.accessor('organizationName', {
        header: t('billing.licensesPage.organization'),
        size: 220,
        cell: ({ getValue }) => <span className="font-semibold">{getValue()}</span>,
      }),
      column.accessor((item) => item.license?.planName ?? '—', {
        id: 'plan',
        header: t('billing.licensesPage.plan'),
        size: 140,
      }),
      column.accessor('state', {
        header: t('billing.licensesPage.state'),
        size: 150,
        cell: ({ getValue }) => <LicenseStateBadge state={getValue()} />,
      }),
      column.accessor((item) => item.license?.endsAt ?? '', {
        id: 'ends',
        header: t('billing.licensesPage.ends'),
        size: 160,
        cell: ({ row }) => {
          const { license, state } = row.original;
          if (!license) return <span className="opacity-40">—</span>;
          const soon = license.daysLeft >= 0 && license.daysLeft <= ENDING_SOON_DAYS;
          return (
            <span className="block text-sm tabular-nums">
              {fmtDay(license.endsAt)}
              <span
                className={cn('block text-xs', {
                  'opacity-60': !soon && state === 'ACTIVE',
                  'text-warning': soon || state === 'GRACE',
                  'text-error': state === 'EXPIRED',
                })}
              >
                {license.daysLeft >= 0
                  ? t('billing.licensesPage.daysleftDaysLeft', {
                      daysLeft: license.daysLeft,
                    })
                  : t('billing.licensesPage.valueDaysAgo', {
                      value: -license.daysLeft,
                    })}
              </span>
            </span>
          );
        },
      }),
      column.accessor('usagePercent', {
        header: t('billing.licensesPage.peakUsage'),
        size: 220,
        cell: ({ row }) => {
          const peak = peakOf(row.original);
          if (!peak) return <span className="opacity-40">—</span>;
          const tone = usageTone(peak.percent);
          return (
            <span className="flex max-w-48 flex-col gap-1 text-sm tabular-nums">
              <span className="flex items-baseline justify-between gap-2">
                <span
                  className={cn({
                    'font-semibold text-warning': tone === 'warning',
                    'font-semibold text-error': tone === 'error',
                  })}
                >
                  {LIMIT_SHORT[peak.key]} {peak.percent}%
                </span>
                <span className="text-xs opacity-70">
                  {fmtNumber(peak.used)} / {fmtNumber(peak.allowed ?? 0)}
                </span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-base-200">
                <span
                  className={cn('block h-full rounded-full', {
                    'bg-primary': tone === 'neutral',
                    'bg-warning': tone === 'warning',
                    'bg-error': tone === 'error',
                  })}
                  style={{ width: `${Math.min(100, peak.percent ?? 0)}%` }}
                />
              </span>
            </span>
          );
        },
      }),
      column.accessor(
        (item) => item.refusedThisMonth.transactions + item.refusedThisMonth.resources,
        {
          id: 'refused',
          header: () => <Right>{t('billing.licensesPage.refusedThisMonth')}</Right>,
          size: 200,
          cell: ({ row }) => {
            const { transactions, resources } = row.original.refusedThisMonth;
            if (!transactions && !resources) return <Right className="opacity-60">0</Right>;
            return (
              <Right>
                <span className="badge badge-soft badge-error badge-sm font-semibold">
                  {[
                    transactions &&
                      t('billing.licensesPage.nTransactions', { n: fmtNumber(transactions) }),
                    resources && t('billing.licensesPage.nAdds', { n: fmtNumber(resources) }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </Right>
            );
          },
        },
      ),
    ],
    [t],
  );

  const data = licenses.data;

  return (
    <BillingLayout
      controls={
        <>
          <ControlGroup label={t('billing.licensesPage.show')}>
            {PRESETS.map((option) => (
              <FilterButton
                key={option.value}
                active={option === preset}
                onClick={() =>
                  update({
                    show: option.value === 'all' ? undefined : option.value,
                    sort: undefined,
                  })
                }
              >
                {option.label}
              </FilterButton>
            ))}
          </ControlGroup>
          <Select<LicenseTier | ''>
            className="w-48"
            label={t('billing.licensesPage.tier')}
            filterDefault=""
            value={tier ?? ''}
            options={[
              { value: '', label: t('billing.licensesPage.everyTier') },
              ...TIERS.map((tier) => ({ value: tier, label: TIER_LABELS[tier] })),
            ]}
            onChange={(next) => update({ tier: next || undefined })}
          />
          <Select<'daysLeft' | 'usage'>
            className="w-48"
            label={t('billing.licensesPage.sort')}
            value={params.sort ?? 'daysLeft'}
            options={[
              { value: 'daysLeft', label: t('billing.licensesPage.soonestEndFirst') },
              { value: 'usage', label: t('billing.licensesPage.highestUsageFirst') },
            ]}
            onChange={(next) => update({ sort: next })}
          />
        </>
      }
    >
      <PageTitle
        title={t('billing.licensesPage.licenses')}
        description={t('billing.licensesPage.everyOrganizationsLicenseHowMuchOf')}
      />

      {licenses.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          {t('billing.licensesPage.couldntLoadLicenses')}
          <Button className="btn-sm" onClick={() => void licenses.refetch()}>
            {t('billing.licensesPage.retry')}
          </Button>
        </div>
      ) : !data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span
            className="loading loading-spinner loading-lg"
            aria-label={t('billing.licensesPage.loading')}
          />
        </div>
      ) : (
        <TableCard
          data={data.items}
          columns={columns}
          emptyMessage={
            tier ? t('billing.licensesPage.noOrganizationMatchesTheseFilters') : preset.empty
          }
          rowProps={(row) =>
            openRow(() => navigate({ pathname: row.organizationId, search: search.toString() }))
          }
          footer={
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-60">
                {data.total
                  ? t('common.range', {
                      from: offset + 1,
                      to: offset + data.items.length,
                      total: fmtNumber(data.total),
                    })
                  : t('billing.licensesPage.none')}
              </span>
              <div className="flex gap-2">
                <Button
                  className="btn-sm"
                  disabled={offset === 0}
                  onClick={() => setPage(page - 1)}
                >
                  {t('billing.licensesPage.previous')}
                </Button>
                <Button
                  className="btn-sm"
                  disabled={offset + PAGE_SIZE >= data.total}
                  onClick={() => setPage(page + 1)}
                >
                  {t('billing.licensesPage.next')}
                </Button>
              </div>
            </div>
          }
        />
      )}
    </BillingLayout>
  );
}

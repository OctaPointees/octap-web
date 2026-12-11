import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type {
  LicenseTier,
  PlatformLicenseListItem,
  PlatformLicenseState,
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
  STATE_LABELS,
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

const PAGE_SIZE = 50;
/** An active license this close to its end is worth a look. */
const ENDING_SOON_DAYS = 30;

/** The questions a System Admin asks of the list, as one click each. */
const PRESETS: Array<{ label: string; params: PlatformLicensesListParams }> = [
  { label: 'All', params: {} },
  { label: 'Ending in 30 days', params: { state: 'ACTIVE', expiresWithinDays: 30 } },
  { label: 'In grace', params: { state: 'GRACE' } },
  { label: 'Expired', params: { state: 'EXPIRED' } },
  { label: 'Over 80%', params: { minUsagePercent: 80, sort: 'usage' } },
  { label: 'No license', params: { state: 'NONE' } },
];

const column = createColumnHelper<PlatformLicenseListItem>();

/** The limit behind an organization's highest usage, with its percent. */
function peakOf(item: PlatformLicenseListItem) {
  const peak = LIMIT_KEYS.map((key) => ({ key, ...item.usage[key] }))
    .filter((u) => u.percent !== null)
    .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
  return peak ?? null;
}

/**
 * Every organization's license and usage (OCT-346): who is ending, in grace, expired, or close to
 * a limit. Filters and sorting are Core's, so they cover every page, not only the one shown.
 */
export function LicensesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useState<PlatformLicensesListParams>({});
  const [offset, setOffset] = useState(0);
  const query = { ...params, limit: PAGE_SIZE, offset };
  const licenses = useLicenses(query);
  const set = (patch: PlatformLicensesListParams) => {
    setParams((current) => ({ ...current, ...patch }));
    setOffset(0);
  };

  const columns = useMemo(
    () => [
      column.accessor('organizationName', {
        header: 'Organization',
        size: 220,
        cell: ({ getValue }) => <span className="font-semibold">{getValue()}</span>,
      }),
      column.accessor((item) => item.license?.planName ?? '—', {
        id: 'plan',
        header: 'Plan',
        size: 140,
      }),
      column.accessor('state', {
        header: 'State',
        size: 150,
        cell: ({ getValue }) => <LicenseStateBadge state={getValue()} />,
      }),
      column.accessor((item) => item.license?.endsAt ?? '', {
        id: 'ends',
        header: 'Ends',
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
                  ? `${license.daysLeft} days left`
                  : `${-license.daysLeft} days ago`}
              </span>
            </span>
          );
        },
      }),
      column.accessor('usagePercent', {
        header: 'Peak usage',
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
          header: () => <Right>Refused this month</Right>,
          size: 200,
          cell: ({ row }) => {
            const { transactions, resources } = row.original.refusedThisMonth;
            if (!transactions && !resources) return <Right className="opacity-60">0</Right>;
            return (
              <Right>
                <span className="badge badge-soft badge-error badge-sm font-semibold">
                  {[
                    transactions && `${fmtNumber(transactions)} transactions`,
                    resources && `${fmtNumber(resources)} adds`,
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
    [],
  );

  const data = licenses.data;
  const presetActive = (preset: PlatformLicensesListParams) =>
    JSON.stringify({ ...preset, tier: params.tier }) === JSON.stringify(params) ||
    (Object.keys(preset).length === 0 && Object.keys(params).every((k) => k === 'tier'));

  return (
    <BillingLayout
      controls={
        <>
          <ControlGroup label="Show">
            {PRESETS.map((preset) => (
              <FilterButton
                key={preset.label}
                active={presetActive(preset.params)}
                onClick={() => {
                  setParams({ ...preset.params, tier: params.tier });
                  setOffset(0);
                }}
              >
                {preset.label}
              </FilterButton>
            ))}
          </ControlGroup>
          <Select<LicenseTier | ''>
            className="w-48"
            label="Tier"
            value={params.tier ?? ''}
            options={[
              { value: '', label: 'Every tier' },
              ...TIERS.map((tier) => ({ value: tier, label: TIER_LABELS[tier] })),
            ]}
            onChange={(tier) => set({ tier: tier || undefined })}
          />
          <Select<'daysLeft' | 'usage'>
            className="w-48"
            label="Sort"
            value={params.sort ?? 'daysLeft'}
            options={[
              { value: 'daysLeft', label: 'Soonest end first' },
              { value: 'usage', label: 'Highest usage first' },
            ]}
            onChange={(sort) => set({ sort })}
          />
        </>
      }
    >
      <PageTitle
        title="Licenses"
        description="Every organization's license, how much of it is used, and what it refused this month."
      />

      {licenses.error ? (
        <div role="alert" className="alert alert-error alert-soft">
          Couldn't load licenses.
          <Button className="btn-sm" onClick={() => void licenses.refetch()}>
            Retry
          </Button>
        </div>
      ) : !data ? (
        <div className="flex min-h-48 items-center justify-center">
          <span className="loading loading-spinner loading-lg" aria-label="Loading" />
        </div>
      ) : (
        <TableCard
          data={data.items}
          columns={columns}
          emptyMessage={
            params.state
              ? `No organization is ${STATE_LABELS[params.state as PlatformLicenseState].toLowerCase()} with these filters.`
              : 'No organization matches these filters.'
          }
          rowProps={(row) => openRow(() => navigate(row.organizationId))}
          footer={
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-60">
                {data.total
                  ? `${offset + 1}–${offset + data.items.length} of ${fmtNumber(data.total)}`
                  : 'None'}
              </span>
              <div className="flex gap-2">
                <Button
                  className="btn-sm"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  Previous
                </Button>
                <Button
                  className="btn-sm"
                  disabled={offset + PAGE_SIZE >= data.total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  Next
                </Button>
              </div>
            </div>
          }
        />
      )}
    </BillingLayout>
  );
}

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type {
  LicenseTier,
  PlatformLicenseListItem,
  PlatformLicenseState,
  PlatformLicensesListParams,
} from '@octap/internal-sdk';
import { Button, createColumnHelper, Table } from '@octap/shared/components';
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
import { LicenseStateBadge, PageTitle } from '../components/Bits';
import { openRow } from '../components/rows';

const PAGE_SIZE = 50;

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
        cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
      }),
      column.accessor((item) => item.license?.planName ?? '—', {
        id: 'plan',
        header: 'Plan',
        size: 130,
      }),
      column.accessor('state', {
        header: 'State',
        size: 110,
        cell: ({ getValue }) => <LicenseStateBadge state={getValue()} />,
      }),
      column.accessor((item) => item.license?.endsAt ?? '', {
        id: 'ends',
        header: 'Ends',
        size: 150,
        cell: ({ row }) =>
          row.original.license ? (
            <span className="text-sm tabular-nums">
              {fmtDay(row.original.license.endsAt)}
              <span className="block text-xs opacity-60">
                {row.original.license.daysLeft >= 0
                  ? `${row.original.license.daysLeft} days left`
                  : `${-row.original.license.daysLeft} days ago`}
              </span>
            </span>
          ) : (
            <span className="opacity-40">—</span>
          ),
      }),
      column.accessor('usagePercent', {
        header: 'Peak usage',
        size: 180,
        cell: ({ row }) => {
          const peak = peakOf(row.original);
          if (!peak) return <span className="opacity-40">—</span>;
          const tone = usageTone(peak.percent);
          return (
            <span
              className={cn('text-sm tabular-nums', {
                'text-warning': tone === 'warning',
                'text-error font-semibold': tone === 'error',
              })}
            >
              {LIMIT_SHORT[peak.key]} {peak.percent}%
              <span className="block text-xs opacity-60">
                {fmtNumber(peak.used)} / {fmtNumber(peak.allowed ?? 0)}
              </span>
            </span>
          );
        },
      }),
      column.accessor(
        (item) => item.refusedThisMonth.transactions + item.refusedThisMonth.resources,
        {
          id: 'refused',
          header: 'Refused this month',
          size: 160,
          cell: ({ row }) => {
            const { transactions, resources } = row.original.refusedThisMonth;
            if (!transactions && !resources) return <span className="opacity-40">0</span>;
            return (
              <span className="text-sm text-error">
                {[
                  transactions && `${fmtNumber(transactions)} transactions`,
                  resources && `${fmtNumber(resources)} adds`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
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
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Licenses"
        description="Every organization's license, how much of it is used, and what it refused this month."
      />

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            aria-pressed={presetActive(preset.params)}
            className={cn('btn btn-sm', presetActive(preset.params) ? 'btn-primary' : 'btn-ghost')}
            onClick={() => {
              setParams({ ...preset.params, tier: params.tier });
              setOffset(0);
            }}
          >
            {preset.label}
          </button>
        ))}
        <select
          aria-label="Tier"
          className="select select-sm ml-auto w-40"
          value={params.tier ?? ''}
          onChange={(e) => set({ tier: (e.target.value || undefined) as LicenseTier | undefined })}
        >
          <option value="">Every tier</option>
          {TIERS.map((tier) => (
            <option key={tier} value={tier}>
              {TIER_LABELS[tier]}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort"
          className="select select-sm w-44"
          value={params.sort ?? 'daysLeft'}
          onChange={(e) => set({ sort: e.target.value as 'daysLeft' | 'usage' })}
        >
          <option value="daysLeft">Soonest end first</option>
          <option value="usage">Highest usage first</option>
        </select>
      </div>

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
        <>
          <Table
            data={data.items}
            columns={columns}
            emptyMessage={
              params.state
                ? `No organization is ${STATE_LABELS[params.state as PlatformLicenseState].toLowerCase()} with these filters.`
                : 'No organization matches these filters.'
            }
            rowProps={(row) => openRow(() => navigate(row.organizationId))}
          />
          <div className="flex items-center justify-between text-sm">
            <span className="opacity-60">
              {data.total
                ? `${offset + 1}–${offset + data.items.length} of ${fmtNumber(data.total)}`
                : 'None'}
            </span>
            <div className="join">
              <Button
                className="btn-sm join-item"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                Previous
              </Button>
              <Button
                className="btn-sm join-item"
                disabled={offset + PAGE_SIZE >= data.total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Buildings,
  CaretRight,
  ChartLineUp,
  Coins,
  MagnifyingGlass,
  Ticket,
  UsersThree,
} from 'phosphor-react';
import type { PlatformOrganizationAnalytics, ProgramAnalyticsDay } from '@octap/internal-sdk';
import { FlowChart } from '@octap/shared/components/charts';
import { createColumnHelper } from '@octap/shared/components';
import { cn } from '@octap/shared/utils';
import { Select } from '@/components/shared/Select';
import {
  ANALYTICS_PERIODS,
  FIGURE_SORTS,
  fmtDay,
  fmtFullDay,
  fmtNumber,
  fmtPeriod,
  fmtShare,
  hasActivity,
  ORGANIZATION_STATUS_LABELS,
  ORGANIZATION_STATUS_TONES,
  share,
  type FigureSort,
  type ProgramFigures,
  initialPeriod,
  type PeriodChoice,
} from '../domain';
import {
  PAGE_SIZE,
  useOrganizationFigures,
  useOrganizations,
  useOrganizationScope,
  useOrganizationSummary,
  usePlatformSummary,
} from '../hooks';
import {
  EmptyState,
  ErrorState,
  Figure,
  FigureGroup,
  FigureHeadline,
  FigureLine,
  Loading,
  ObservabilityLayout,
  OrganizationPicker,
  PageTitle,
  Pager,
  Panel,
  PeriodPicker,
  Section,
} from '../components/Bits';
import { Right, TableCard } from '@/components/shared/TableCard';

const trendPoints = (days: ProgramAnalyticsDay[]) =>
  days.map((day) => ({
    label: fmtDay(day.start),
    detail: fmtFullDay(day.start),
    inflow: day.earned,
    outflow: day.redeemed,
  }));

/** Points, members and vouchers for a period: the platform's totals or one organization's. */
function Figures({
  figures,
  activeOrganizations,
}: {
  figures: ProgramFigures;
  /** Across the platform only: organizations with activity in the period. */
  activeOrganizations?: number;
}) {
  const { circulation, engagement, vouchers } = figures;
  const reversed = share(circulation.reversed, circulation.earned);
  return (
    <>
      {activeOrganizations !== undefined && (
        <FigureHeadline
          icon={Buildings}
          title="Organizations"
          label="Active"
          value={fmtNumber(activeOrganizations)}
          note="With activity this period"
        />
      )}
      <FigureGroup icon={Coins} title="Points">
        <Figure label="Earned" value={fmtNumber(circulation.earned)} />
        <Figure
          label="Redeemed"
          value={fmtNumber(circulation.redeemed)}
          note={`${fmtShare(share(circulation.redeemed, circulation.earned))} of earned`}
        />
        <Figure
          label="Reversed"
          value={fmtNumber(circulation.reversed)}
          note={`${fmtShare(reversed)} of earned`}
          tone={reversed !== null && reversed >= 5 ? 'warning' : undefined}
        />
        <Figure
          label="Net change"
          value={`${circulation.net > 0 ? '+' : ''}${fmtNumber(circulation.net)}`}
          tone={circulation.net > 0 ? 'good' : undefined}
        />
      </FigureGroup>
      <FigureGroup icon={UsersThree} title="Members">
        <Figure
          label="Active"
          value={fmtNumber(engagement.activeMembers)}
          note={`${fmtShare(share(engagement.activeMembers, engagement.enrolledMembers))} of enrolled`}
        />
        <Figure label="Enrolled" value={fmtNumber(engagement.enrolledMembers)} note="All-time" />
      </FigureGroup>
      <FigureGroup icon={Ticket} title="Vouchers">
        <Figure label="Claimed" value={fmtNumber(vouchers.claimed)} />
        <Figure
          label="Redeemed"
          value={fmtNumber(vouchers.redeemed)}
          note={`${fmtShare(share(vouchers.redeemed, vouchers.claimed))} of claimed`}
          tone="good"
        />
        <FigureLine
          label="Expired unused"
          value={fmtNumber(vouchers.expiredUnused)}
          tone={vouchers.expiredUnused > 0 ? 'warning' : undefined}
        />
      </FigureGroup>
    </>
  );
}

const column = createColumnHelper<PlatformOrganizationAnalytics>();

/** A figure aligned right, bold when there is something to see. */
const Amount = ({ value, strong = false }: { value: number; strong?: boolean }) => (
  <Right className={cn(strong && value > 0 && 'font-semibold')}>{fmtNumber(value)}</Right>
);

/** Every organization's figures, dormant ones too; a row opens that organization's view. */
function OrganizationTable({
  choice,
  onOpen,
}: {
  choice: PeriodChoice;
  onOpen: (organizationId: string) => void;
}) {
  const [sort, setSort] = useState<FigureSort>('earned');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const figures = useOrganizationFigures(choice.period, sort, page, true);
  // Core's figures have no search: this narrows the page already loaded.
  const term = search.trim().toLowerCase();
  const rows = useMemo(
    () =>
      (figures.data?.items ?? []).filter(
        (org) =>
          !term || org.name.toLowerCase().includes(term) || org.slug.toLowerCase().includes(term),
      ),
    [figures.data, term],
  );

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: 'Organization',
        size: 220,
        cell: ({ row }) => (
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{row.original.name}</span>
            <span className="truncate font-mono text-xs opacity-60">{row.original.slug}</span>
          </span>
        ),
      }),
      column.accessor('status', {
        header: 'Status',
        size: 120,
        cell: ({ getValue }) => (
          <span
            className={cn(
              'badge badge-soft',
              ORGANIZATION_STATUS_TONES[getValue()] ?? 'badge-ghost',
            )}
          >
            {ORGANIZATION_STATUS_LABELS[getValue()] ?? getValue()}
          </span>
        ),
      }),
      column.accessor('earned', {
        header: () => <Right>Earned</Right>,
        size: 120,
        cell: ({ getValue }) => <Amount value={getValue()} strong />,
      }),
      column.accessor('redeemed', {
        header: () => <Right>Redeemed</Right>,
        size: 120,
        cell: ({ getValue }) => <Amount value={getValue()} />,
      }),
      column.accessor('activeMembers', {
        header: () => <Right>Active members</Right>,
        size: 160,
        cell: ({ row }) => {
          const { activeMembers, enrolledMembers } = row.original;
          return (
            <span className="flex items-center justify-end gap-2 tabular-nums">
              <span className={cn(activeMembers > 0 && 'font-semibold')}>
                {fmtNumber(activeMembers)}
              </span>
              {activeMembers > 0 && (
                <span className="badge badge-ghost badge-sm font-semibold">
                  {fmtShare(share(activeMembers, enrolledMembers))}
                </span>
              )}
            </span>
          );
        },
      }),
      column.accessor('enrolledMembers', {
        header: () => <Right>Enrolled</Right>,
        size: 110,
        cell: ({ getValue }) => <Amount value={getValue()} />,
      }),
      column.display({
        id: 'open',
        size: 48,
        cell: () => (
          <CaretRight size={14} weight="bold" aria-hidden className="ml-auto opacity-50" />
        ),
      }),
    ],
    [],
  );

  return (
    <Section
      title="By organization"
      description="Every organization, dormant ones included. Open one to see its own summary."
      actions={
        <>
          <label className="input input-sm w-56">
            <MagnifyingGlass size={14} aria-hidden className="opacity-60" />
            <input
              type="search"
              aria-label="Search organization"
              placeholder="Search organization…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <Select
            label="Sort organizations"
            labelHidden
            className="w-52"
            value={sort}
            options={FIGURE_SORTS}
            onChange={(next) => {
              setSort(next);
              setPage(1);
            }}
          />
        </>
      }
    >
      {figures.error ? (
        <ErrorState
          error={figures.error}
          what="the organizations' figures"
          onRetry={() => void figures.refetch()}
        />
      ) : !figures.data ? (
        <Loading label="Loading organizations' figures" />
      ) : (
        <TableCard
          className="h-full overflow-y-scroll"
          data={rows}
          columns={columns}
          emptyMessage={
            term
              ? `No organization on this page matches “${search.trim()}”.`
              : 'No organization yet.'
          }
          rowProps={(row) => ({
            className: 'cursor-pointer hover:bg-base-200',
            tabIndex: 0,
            onClick: () => onOpen(row.organizationId),
            onKeyDown: (event) => {
              if (event.key === 'Enter') onOpen(row.organizationId);
            },
          })}
          footer={
            <Pager
              page={page}
              pageSize={PAGE_SIZE}
              shown={figures.data.items.length}
              total={figures.data.total}
              onPage={setPage}
            />
          }
        />
      )}
    </Section>
  );
}

/**
 * Business analytics (OCT-345 part 1): across every organization, or for one, the same summary
 * its Owner sees on Insights. Every figure is Core's, for the chosen period.
 */
export function AnalyticsPage() {
  const [organizationId, setOrganizationId] = useOrganizationScope();
  const [choice, setChoice] = useState(() =>
    initialPeriod(ANALYTICS_PERIODS.presets, ANALYTICS_PERIODS.initial),
  );
  const platform = usePlatformSummary(choice.period, !organizationId);
  const organization = useOrganizationSummary(organizationId, choice.period);
  const organizations = useOrganizations();
  const summary = organizationId ? organization : platform;
  const name = organizations.data?.find((org) => org.id === organizationId)?.name;

  const figures =
    summary.data && !summary.isPlaceholderData && hasActivity(summary.data) ? (
      <Figures
        figures={summary.data}
        activeOrganizations={
          !organizationId && platform.data ? platform.data.activeOrganizations : undefined
        }
      />
    ) : undefined;

  return (
    <ObservabilityLayout
      controls={
        <>
          <OrganizationPicker value={organizationId} onChange={setOrganizationId} />
          <PeriodPicker
            presets={ANALYTICS_PERIODS.presets}
            maxDays={ANALYTICS_PERIODS.maxDays}
            value={choice}
            onChange={setChoice}
          />
        </>
      }
      figures={figures}
    >
      <PageTitle
        title={organizationId ? `Analytics · ${name ?? 'Organization'}` : 'Analytics'}
        description={
          summary.data
            ? `Confirmed activity from ${fmtPeriod(summary.data)}. Days run midnight to midnight UTC.`
            : 'Confirmed activity only. Days run midnight to midnight UTC.'
        }
      />

      {summary.error ? (
        <ErrorState
          error={summary.error}
          what={organizationId ? "this organization's analytics" : 'platform analytics'}
          onRetry={() => void summary.refetch()}
        />
      ) : !summary.data || summary.isPlaceholderData ? (
        <Loading label="Loading analytics" />
      ) : hasActivity(summary.data) ? (
        <Panel
          title="Earned and redeemed per day"
          description="Earned above the line, redeemed below it, the net as a line."
        >
          <FlowChart
            data={trendPoints(summary.data.dailyTrend)}
            label="Points earned and redeemed per day"
            inflowLabel="Earned"
            outflowLabel="Redeemed"
            netLabel="Net"
            height={260}
            emptyMessage="No points moved in this period."
          />
        </Panel>
      ) : (
        <EmptyState icon={ChartLineUp} title="No activity in this period">
          No points moved, no member was active and no voucher was claimed. Try a longer period.
        </EmptyState>
      )}

      {!organizationId && <OrganizationTable choice={choice} onOpen={setOrganizationId} />}
    </ObservabilityLayout>
  );
}

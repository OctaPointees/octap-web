import { useMemo, useState } from 'react';
import {
  Buildings,
  CaretRight,
  ChartLineUp,
  Coins,
  MagnifyingGlass,
  Ticket,
  UsersThree,
  Gift,
  ArrowCounterClockwise,
  TrendUp,
  UserPlus,
  CheckCircle,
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
import { t } from '@octap/shared/i18n';
import { useTranslation } from 'react-i18next';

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
          title={t('observability.analyticsPage.organizations')}
          label={t('observability.analyticsPage.active')}
          value={fmtNumber(activeOrganizations)}
          note={t('observability.analyticsPage.withActivityThisPeriod')}
        />
      )}
      <FigureGroup icon={Coins} title={t('observability.analyticsPage.points')}>
        <Figure
          label={t('observability.analyticsPage.earned')}
          hue="teal"
          icon={Coins}
          value={fmtNumber(circulation.earned)}
        />
        <Figure
          label={t('observability.analyticsPage.redeemed')}
          hue="teal"
          icon={Gift}
          value={fmtNumber(circulation.redeemed)}
          note={t('observability.analyticsPage.ofEarned', {
            share: fmtShare(share(circulation.redeemed, circulation.earned)),
          })}
        />
        <Figure
          label={t('observability.analyticsPage.reversed')}
          hue="slate"
          icon={ArrowCounterClockwise}
          value={fmtNumber(circulation.reversed)}
          note={t('observability.analyticsPage.ofEarned', { share: fmtShare(reversed) })}
          tone={reversed !== null && reversed >= 5 ? 'warning' : undefined}
        />
        <Figure
          label={t('observability.analyticsPage.netChange')}
          hue="green"
          icon={TrendUp}
          value={`${circulation.net > 0 ? '+' : ''}${fmtNumber(circulation.net)}`}
          tone={circulation.net > 0 ? 'good' : undefined}
        />
      </FigureGroup>
      <FigureGroup icon={UsersThree} title={t('observability.analyticsPage.members')}>
        <Figure
          label={t('observability.analyticsPage.active')}
          hue="violet"
          icon={UsersThree}
          value={fmtNumber(engagement.activeMembers)}
          note={t('observability.analyticsPage.ofEnrolled', {
            share: fmtShare(share(engagement.activeMembers, engagement.enrolledMembers)),
          })}
        />
        <Figure
          label={t('observability.analyticsPage.enrolled')}
          hue="violet"
          icon={UserPlus}
          value={fmtNumber(engagement.enrolledMembers)}
          note={t('observability.analyticsPage.allTime')}
        />
      </FigureGroup>
      <FigureGroup icon={Ticket} title={t('observability.analyticsPage.vouchers')}>
        <Figure
          label={t('observability.analyticsPage.claimed')}
          hue="blue"
          icon={Ticket}
          value={fmtNumber(vouchers.claimed)}
        />
        <Figure
          label={t('observability.analyticsPage.redeemed')}
          hue="green"
          icon={CheckCircle}
          value={fmtNumber(vouchers.redeemed)}
          note={t('observability.analyticsPage.ofClaimed', {
            share: fmtShare(share(vouchers.redeemed, vouchers.claimed)),
          })}
          tone="good"
        />
        <FigureLine
          label={t('observability.analyticsPage.expiredUnused')}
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

/** How the organizations table is sorted, paged and searched. */
interface TableView {
  sort: FigureSort;
  page: number;
  search: string;
}

/**
 * Every organization's figures, dormant ones too; a row opens that organization's view. The page
 * keeps the sort, page and search, so clearing the organization finds the table as it was.
 */
function OrganizationTable({
  choice,
  onOpen,
  view,
  onView,
}: {
  choice: PeriodChoice;
  onOpen: (organizationId: string) => void;
  view: TableView;
  onView: (view: TableView) => void;
}) {
  // Rebuilds the memoized text below when the language changes.
  const { t } = useTranslation();
  const { sort, page, search } = view;
  const setPage = (next: number) => onView({ ...view, page: next });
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
        header: t('observability.analyticsPage.organization'),
        size: 220,
        cell: ({ row }) => (
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{row.original.name}</span>
            <span className="truncate font-mono text-xs opacity-60">{row.original.slug}</span>
          </span>
        ),
      }),
      column.accessor('status', {
        header: t('observability.analyticsPage.status'),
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
        header: () => <Right>{t('observability.analyticsPage.earned')}</Right>,
        size: 120,
        cell: ({ getValue }) => <Amount value={getValue()} strong />,
      }),
      column.accessor('redeemed', {
        header: () => <Right>{t('observability.analyticsPage.redeemed')}</Right>,
        size: 120,
        cell: ({ getValue }) => <Amount value={getValue()} />,
      }),
      column.accessor('activeMembers', {
        header: () => <Right>{t('observability.analyticsPage.activeMembers')}</Right>,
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
        header: () => <Right>{t('observability.analyticsPage.enrolled')}</Right>,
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
    [t],
  );

  return (
    <Section
      title={t('observability.analyticsPage.byOrganization')}
      description={t('observability.analyticsPage.everyOrganizationDormantOnesIncludedOpen')}
      actions={
        <>
          <label className="input input-sm w-56">
            <MagnifyingGlass size={14} aria-hidden className="opacity-60" />
            <input
              type="search"
              aria-label={t('observability.analyticsPage.searchOrganization')}
              placeholder={t('observability.analyticsPage.searchOrganization2')}
              value={search}
              onChange={(event) => onView({ ...view, search: event.target.value })}
            />
          </label>
          <Select
            label={t('observability.analyticsPage.sortOrganizations')}
            labelHidden
            className="w-52"
            value={sort}
            options={FIGURE_SORTS}
            onChange={(next) => onView({ ...view, sort: next, page: 1 })}
          />
        </>
      }
    >
      {figures.error ? (
        <ErrorState
          error={figures.error}
          what={t('observability.errorState.organizationsFigures')}
          onRetry={() => void figures.refetch()}
        />
      ) : !figures.data ? (
        <Loading label={t('observability.analyticsPage.loadingOrganizationsFigures')} />
      ) : (
        <TableCard
          data={rows}
          columns={columns}
          emptyMessage={
            term
              ? t('observability.analyticsPage.noOrganizationOnThisPageMatches', {
                  value: search.trim(),
                })
              : t('observability.analyticsPage.noOrganizationYet')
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
 * Business analytics: across every organization, or for one, the same summary its Owner sees on
 * Insights. Every figure is Core's, for the chosen period.
 */
export function AnalyticsPage() {
  const [organizationId, setOrganizationId] = useOrganizationScope();
  const [choice, setChoice] = useState(() =>
    initialPeriod(ANALYTICS_PERIODS.presets, ANALYTICS_PERIODS.initial),
  );
  const [tableView, setTableView] = useState<TableView>({ sort: 'earned', page: 1, search: '' });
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
        title={
          organizationId
            ? t('observability.analyticsPage.analyticsValue', {
                value: name ?? t('observability.analyticsPage.organization'),
              })
            : t('observability.analyticsPage.analytics')
        }
        description={
          summary.data
            ? t('observability.analyticsPage.confirmedActivityFromDataDaysRun', {
                data: fmtPeriod(summary.data),
              })
            : t('observability.analyticsPage.confirmedActivityOnlyDaysRunMidnight')
        }
      />

      {summary.error ? (
        <ErrorState
          error={summary.error}
          what={
            organizationId
              ? t('observability.errorState.thisOrganizationsAnalytics')
              : t('observability.errorState.platformAnalytics')
          }
          onRetry={() => void summary.refetch()}
        />
      ) : !summary.data || summary.isPlaceholderData ? (
        <Loading label={t('observability.analyticsPage.loadingAnalytics')} />
      ) : hasActivity(summary.data) ? (
        <Panel
          title={t('observability.analyticsPage.earnedAndRedeemedPerDay')}
          description={t('observability.analyticsPage.earnedAboveTheLineRedeemedBelow')}
        >
          <FlowChart
            data={trendPoints(summary.data.dailyTrend)}
            label={t('observability.analyticsPage.pointsEarnedAndRedeemedPerDay')}
            inflowLabel={t('observability.analyticsPage.earned')}
            outflowLabel={t('observability.analyticsPage.redeemed')}
            netLabel={t('observability.analyticsPage.net')}
            height={260}
            emptyMessage={t('observability.analyticsPage.noPointsMovedInThisPeriod')}
          />
        </Panel>
      ) : (
        <EmptyState
          icon={ChartLineUp}
          title={t('observability.analyticsPage.noActivityInThisPeriod')}
        >
          {t('observability.analyticsPage.noPointsMovedNoMemberWas')}
        </EmptyState>
      )}

      {!organizationId && (
        <OrganizationTable
          choice={choice}
          onOpen={setOrganizationId}
          view={tableView}
          onView={setTableView}
        />
      )}
    </ObservabilityLayout>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { DonutChart, LineChart, type SharePoint } from '@octap/shared/components/charts';
import { Card } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { ActivityHeatmap } from '@/app/transactions/components/ActivityHeatmap';
import {
  ACTIVITY_DAYS,
  useDailyActivity,
  type DayActivity,
} from '@/app/transactions/hooks/useDailyActivity';
import { cn } from '@/utils/cn';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import { CHART_DAYS, netLine } from '../domain/pointsActivity';
import { dateFormat, t } from '@octap/shared/i18n';

const fullDay = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

function ChartLoader() {
  return (
    <Loader
      label={t('dashboard.pointsActivity.loadingPointsActivity')}
      block
      className="h-full min-h-0"
    />
  );
}

function TransactionsLink() {
  const { slug } = useOrganization();
  return (
    <Link className="link text-sm font-normal" to={organizationPath(slug, 'transactions')}>
      {t('dashboard.pointsActivity.allTransactions')}
    </Link>
  );
}

/**
 * Whether an element is wider than it is tall, kept up to date as it is resized. A little extra
 * width is needed before it counts, so a nearly square part doesn't flip back and forth.
 */
function useLandscape() {
  const ref = useRef<HTMLDivElement>(null);
  const [shape, setShape] = useState({ landscape: true, roomForShare: true });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const landscape = width > height * 1.3;
      // The share goes beside the heatmap or under it; without room for it there, it's left out.
      setShape({
        landscape,
        roomForShare: landscape ? width >= ROOM_BESIDE : height >= ROOM_BELOW,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, ...shape };
}

/**
 * Space the heatmap and the share need together, in pixels: side by side (heatmap 444 wide, share
 * about 280, the gap between) and stacked (heatmap and its mode line about 150 tall, share 128).
 */
const ROOM_BESIDE = 760;
const ROOM_BELOW = 310;

/**
 * Points earned against points redeemed over the heatmap's 64 days, summed from the same daily
 * totals. Expired points join as a third slice once Core's analytics reports them.
 */
function OutcomeShare({ days }: { days: DayActivity[] | undefined }) {
  const earned = days?.reduce((sum, day) => sum + day.earned, 0) ?? 0;
  const redeemed = days?.reduce((sum, day) => sum + day.redeemed, 0) ?? 0;
  const slices: SharePoint[] = [
    { label: t('dashboard.pointsActivity.earned'), value: earned, color: 'var(--color-primary)' },
    {
      label: t('dashboard.pointsActivity.redeemed'),
      value: redeemed,
      color: 'var(--color-accent)',
    },
  ];
  const total = earned + redeemed;

  return (
    <div className="flex items-center justify-evenly gap-4">
      <div className="size-32 shrink-0">
        <DonutChart
          data={slices}
          label={t('dashboard.pointsActivity.pointsEarnedAndRedeemed')}
          totalCaption={t('dashboard.pointsActivity.points')}
          height={128}
          loading={!days}
          emptyMessage={t('dashboard.pointsActivity.noPointsYet')}
          placeholder={
            <Loader
              size="sm"
              label={t('dashboard.pointsActivity.loadingPoints')}
              block
              className="h-full min-h-0"
            />
          }
        />
      </div>
      <ul className="flex min-w-0 flex-col gap-1.5 text-sm">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: slice.color }}
            />
            <span className="opacity-80">{slice.label}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums">
              {total ? `${Math.round((slice.value / total) * 100)}%` : '0%'}
            </span>
          </li>
        ))}
        <li className="text-xs opacity-50">
          {t('dashboard.pointsActivity.lastActivityDaysDays', {
            ACTIVITY_DAYS: ACTIVITY_DAYS,
          })}
        </li>
      </ul>
    </div>
  );
}

/**
 * The 64-day heatmap, the same one the Transactions page shows, with how its points split between
 * earned and redeemed. Side by side when the part is wider than tall, stacked when it is taller.
 */
export function ActivityPart() {
  const activity = useDailyActivity();
  const { ref, landscape, roomForShare } = useLandscape();
  return (
    <Card
      dense
      title={t('dashboard.pointsActivity.recentActivity')}
      actions={<TransactionsLink />}
      className="flex h-full flex-col"
      bodyClassName="min-h-0 flex-1"
    >
      <div
        ref={ref}
        className={cn(
          'flex size-full gap-6',
          landscape ? 'flex-row items-center justify-between' : 'flex-col justify-center',
        )}
      >
        <ActivityHeatmap />
        {/* A failed read shows its error in the heatmap: no share of nothing beside it. */}
        {roomForShare && !activity.error && <OutcomeShare days={activity.days(ACTIVITY_DAYS)} />}
      </div>
    </Card>
  );
}

/** One figure beside the overview chart, such as "Earned +1,200". */
function OverviewFigure({
  label,
  value,
  className,
  tileClassName,
}: {
  label: string;
  value: number;
  className?: string;
  /** The tile's tint, matching the figure's colour in the chart. */
  tileClassName?: string;
}) {
  return (
    <div className={cn('min-w-0 rounded-box px-3 py-1.5', tileClassName)}>
      <dt className="text-xs font-medium opacity-70">{label}</dt>
      <dd className={cn('truncate text-xl font-bold tracking-tight tabular-nums', className)}>
        <AnimatedNumber value={value} signed />
      </dd>
    </div>
  );
}

/**
 * Points earned and redeemed: how far points outstanding moved over the period, as a stepped line,
 * with the period's earned, redeemed and net beside it. Hovering a day shows that day's instead.
 */
export function FlowPart() {
  const activity = useDailyActivity();
  const days = activity.days(CHART_DAYS);
  const [hovered, setHovered] = useState<number | null>(null);
  const day = hovered === null ? undefined : days?.[hovered];
  const earned = day ? day.earned : (days?.reduce((sum, each) => sum + each.earned, 0) ?? 0);
  const redeemed = day ? day.redeemed : (days?.reduce((sum, each) => sum + each.redeemed, 0) ?? 0);
  return (
    <Card
      dense
      title={t('dashboard.pointsActivity.earnedAndRedeemed')}
      actions={<TransactionsLink />}
      className="flex h-full flex-col"
      bodyClassName="@container flex min-h-0 flex-1 flex-col"
    >
      <p className="-mt-2 mb-2 text-xs opacity-60">
        {t('dashboard.pointsActivity.changeInPointsOutstandingLastChart', {
          CHART_DAYS: CHART_DAYS,
        })}
      </p>
      <div className="flex min-h-0 flex-1 flex-col gap-4 @lg:flex-row">
        {/* Takes the rest of the part's height. */}
        <div className="min-h-0 min-w-0 flex-1">
          <LineChart
            data={days ? netLine(days) : []}
            label={t('dashboard.pointsActivity.changeInPointsOutstanding')}
            height="fill"
            onHover={setHovered}
            brand
            loading={!days && !activity.error}
            error={activity.error}
            retrying={activity.isFetching}
            onRetry={() => void activity.refetch()}
            placeholder={<ChartLoader />}
          />
        </div>
        {days && (
          <div className="flex shrink-0 flex-col gap-2 @lg:w-36">
            <p className="text-xs font-medium opacity-60">
              {day
                ? fullDay().format(day.time)
                : t('dashboard.pointsActivity.lastChartDaysDays', {
                    CHART_DAYS: CHART_DAYS,
                  })}
            </p>
            <dl className="grid grid-cols-3 gap-2 @lg:grid-cols-1">
              <OverviewFigure
                label={t('dashboard.pointsActivity.earned')}
                value={earned}
                className="text-primary"
                tileClassName="bg-primary/8"
              />
              <OverviewFigure
                label={t('dashboard.pointsActivity.redeemed')}
                value={-redeemed}
                className="text-accent"
                tileClassName="bg-accent/8"
              />
              <OverviewFigure
                label={t('dashboard.pointsActivity.net')}
                value={earned - redeemed}
                tileClassName="bg-base-200"
              />
            </dl>
          </div>
        )}
      </div>
    </Card>
  );
}

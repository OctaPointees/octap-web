import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  CandleChart,
  DonutChart,
  FlowChart,
  type SharePoint,
} from '@octap/shared/components/charts';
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
import { CHART_DAYS, flowPoints, netCandles } from '../domain/pointsActivity';
import { t } from '@octap/shared/i18n';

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
    { label: t('dashboard.pointsActivity.earned'), value: earned, color: 'var(--color-success)' },
    { label: t('dashboard.pointsActivity.redeemed'), value: redeemed, color: 'var(--color-error)' },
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
        {roomForShare && <OutcomeShare days={activity.error ? [] : activity.days(ACTIVITY_DAYS)} />}
      </div>
    </Card>
  );
}

/** Points earned above the axis and redeemed below it, per day, with the net as a line. */
export function FlowPart() {
  const activity = useDailyActivity();
  const days = activity.days(CHART_DAYS);
  return (
    <Card
      title={t('dashboard.pointsActivity.earnedAndRedeemed')}
      actions={<TransactionsLink />}
      className="flex h-full flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
    >
      <p className="-mt-2 mb-3 text-xs opacity-60">
        {t('dashboard.pointsActivity.pointsPerDayLastChartDays', {
          CHART_DAYS: CHART_DAYS,
        })}
      </p>
      {/* Takes the rest of the part's height. */}
      <div className="min-h-0 flex-1">
        <FlowChart
          data={days ? flowPoints(days) : []}
          label={t('dashboard.pointsActivity.pointsEarnedAndRedeemed')}
          inflowLabel={t('dashboard.pointsActivity.earned')}
          outflowLabel={t('dashboard.pointsActivity.redeemed')}
          height="fill"
          loading={!days && !activity.error}
          error={activity.error}
          retrying={activity.isFetching}
          onRetry={() => void activity.refetch()}
          placeholder={<ChartLoader />}
        />
      </div>
    </Card>
  );
}

/** How points outstanding moved each day, as candles, since the first day shown. */
export function NetCandlesPart() {
  const activity = useDailyActivity();
  const days = activity.days(CHART_DAYS);
  return (
    <Card
      title={t('dashboard.pointsActivity.netPoints')}
      actions={<TransactionsLink />}
      className="flex h-full flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
    >
      <p className="-mt-2 mb-3 text-xs opacity-60">
        {t('dashboard.pointsActivity.changeInPointsOutstandingSinceChart', {
          CHART_DAYS: CHART_DAYS,
        })}
      </p>
      {/* Takes the rest of the part's height. */}
      <div className="min-h-0 flex-1">
        <CandleChart
          data={days ? netCandles(days) : []}
          label={t('dashboard.pointsActivity.netPoints')}
          height="fill"
          loading={!days && !activity.error}
          error={activity.error}
          retrying={activity.isFetching}
          onRetry={() => void activity.refetch()}
          placeholder={<ChartLoader />}
        />
      </div>
    </Card>
  );
}

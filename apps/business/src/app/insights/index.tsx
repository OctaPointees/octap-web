import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ChartLineUp,
  CheckCircle,
  Coins,
  Info,
  Ticket,
  UsersThree,
  Warning,
  type Icon,
} from 'phosphor-react';
import {
  DonutChart,
  FlowChart,
  SeriesChart,
  type SharePoint,
} from '@octap/shared/components/charts';
import { DateRangeField, type DayRange } from '@octap/shared/components';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { membersPath, transactionsPath, type TransactionsLink } from '@/app/organization/utils';
import { isNoProgram, useIssuanceBudget } from '@/app/dashboard/hooks/useDashboardData';
import { cn } from '@/utils/cn';
import { useUrlFilters } from '@/utils/useUrlFilters';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import {
  customPeriod,
  DEFAULT_PRESET,
  hasActivity,
  MAX_DAYS,
  PERIOD_PRESETS,
  periodLink,
  presetPeriod,
  share,
  WATCH,
  whatToWatch,
  type Period,
  type PeriodPreset,
  type ProgramSummary,
} from './domain/insights';
import { useProgramInsights } from './hooks/useProgramInsights';
import { PointsExpirySection } from './components/PointsExpiry';
import { dateFormat, t } from '@octap/shared/i18n';

const dayLabel = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const fullDay = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** "12%", or a dash when there is nothing to compare with. */
const percent = (value: number | null) => (value === null ? '-' : `${value}%`);

/**
 * One figure: its value, a short note under it, and a one-line explanation of what it means. With
 * `to`, the value links to the list it counts.
 */
function Figure({
  label,
  value,
  signed,
  note,
  explanation,
  tone,
  to,
}: {
  label: string;
  value: number;
  /** Show "+" on a gain as well as "-" on a loss. */
  signed?: boolean;
  note?: string;
  explanation: string;
  tone?: 'good' | 'warning';
  to?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs opacity-70">{label}</dt>
      <dd
        className={cn('text-lg font-semibold tracking-tight tabular-nums', {
          'text-success': tone === 'good',
          'text-warning': tone === 'warning',
        })}
      >
        {to ? (
          <Link
            to={to}
            className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
            title={t('insights.insights.showTheValueList', {
              value: label.toLowerCase(),
            })}
          >
            <AnimatedNumber value={value} signed={signed} />
          </Link>
        ) : (
          <AnimatedNumber value={value} signed={signed} />
        )}
      </dd>
      {note && <dd className="text-xs tabular-nums opacity-70">{note}</dd>}
      <dd className="mt-1 text-xs leading-relaxed opacity-55">{explanation}</dd>
    </div>
  );
}

/** A card of figures under one question, such as "Are points being used?". */
function Group({
  icon: GroupIcon,
  title,
  question,
  children,
  chart,
}: {
  icon: Icon;
  title: string;
  question: string;
  children: ReactNode;
  /** The card's main chart, above the figures, showing how they relate. */
  chart?: ReactNode;
}) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <GroupIcon size={18} aria-hidden />
          {title}
        </span>
      }
    >
      <p className="-mt-2 mb-6 text-sm opacity-60">{question}</p>
      {chart}
      <dl className="grid grid-cols-2 gap-x-8 gap-y-6">{children}</dl>
    </Card>
  );
}

/** A chart at the top of a card, set off from the figures under it. */
const chartBlock = 'mb-6 flex flex-col border-b border-base-300 pb-6';

/**
 * How a whole splits into parts, as a donut with the total in the hole and a legend of shares
 * beside it. `note` says when the split is worth a look (the "What to watch" rule of thumb).
 */
function ShareDonut({
  label,
  slices,
  totalCaption,
  note,
}: {
  label: string;
  slices: SharePoint[];
  /** Under the total in the hole, such as "enrolled". */
  totalCaption: string;
  note?: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (!total) return null;
  return (
    <div className={cn(chartBlock, 'gap-4')}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <div className="flex items-center gap-6">
        <div className="size-44 shrink-0">
          <DonutChart data={slices} label={label} totalCaption={totalCaption} height={176} />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-2.5 text-sm">
          {slices.map((slice) => (
            <li key={slice.label} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                // The slice's own colour, so the legend matches the ring.
                style={{ backgroundColor: slice.color }}
              />
              <span className="truncate opacity-80">{slice.label}</span>
              <span className="ml-auto pl-3 font-semibold tabular-nums">
                {Math.round((slice.value / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
      {note && <p className="text-xs opacity-55">{note}</p>}
    </div>
  );
}

/**
 * Points earned and redeemed so far in the period, as two running totals: the gap between the
 * lines is what members haven't spent yet.
 */
function RunningTotals({ days }: { days: ProgramSummary['dailyTrend'] }) {
  // Each day adds to the totals of the day before it.
  const data = days.reduce<{ label: string; values: [number, number] }[]>((points, day) => {
    const [earned, redeemed] = points.at(-1)?.values ?? [0, 0];
    points.push({
      label: dayLabel().format(Date.parse(day.start)),
      values: [earned + day.earned, redeemed + day.redeemed],
    });
    return points;
  }, []);
  const [earned, redeemed] = data.at(-1)?.values ?? [0, 0];
  if (!earned && !redeemed) return null;
  return (
    <div className={cn(chartBlock, 'gap-3')}>
      <p className="text-sm font-medium opacity-80">
        {t('insights.insights.pointsSoFarInThisPeriod')}
      </p>
      <SeriesChart
        data={data}
        series={[
          { name: t('insights.insights.earned'), type: 'line' },
          { name: t('insights.insights.redeemed'), type: 'line' },
        ]}
        label={t('insights.insights.pointsSoFarInThisPeriod')}
        height={220}
      />
      <p className="text-xs opacity-55">{t('insights.insights.theGapIsEarnedMinusRedeemed')}</p>
    </div>
  );
}

/** The period: quick choices, or a range of days, applied once its last day is picked. */
function PeriodPicker({
  preset,
  customRange,
  onPreset,
  onCustom,
}: {
  preset: PeriodPreset | 'custom';
  /** The custom days from the address, when the page opens on one. */
  customRange: DayRange | null;
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (range: DayRange) => void;
}) {
  // Read once when the picker mounts, not on every render.
  const [today] = useState(() => isoDay(Date.now()));
  const [custom, setCustom] = useState(preset === 'custom');
  const [range, setRange] = useState<DayRange>(
    () =>
      customRange ?? {
        from: isoDay(Date.now() - 29 * 86_400_000),
        to: today,
      },
  );
  const checked = customPeriod(range.from, range.to);

  return (
    // A row of its own under the heading: the quick choices, then, for Custom, the range opening
    // to their right. On a narrow screen it wraps onto the next line.
    <div className="mb-4 flex max-w-full flex-wrap items-center gap-x-3 gap-y-2">
      <Segmented
        className="max-w-full overflow-x-auto"
        value={custom ? 'custom' : preset}
        onValueChange={(value) => {
          if (value === 'custom') return setCustom(true);
          setCustom(false);
          onPreset(value as PeriodPreset);
        }}
        options={[
          ...PERIOD_PRESETS.map(({ value, label }) => ({ value, label })),
          { value: 'custom', label: t('insights.insights.custom') },
        ]}
      />
      {custom && (
        <div className="animate-reveal flex flex-wrap items-center gap-2">
          <DateRangeField
            label={t('insights.insights.customPeriod')}
            labelClassName="sr-only"
            size="sm"
            className="w-72"
            value={range}
            max={today}
            maxDays={MAX_DAYS}
            onValueChange={(next) => {
              setRange(next);
              if (customPeriod(next.from, next.to).period) onCustom(next);
            }}
          />
          {checked.error && (
            <p role="alert" className="text-xs text-error">
              {checked.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The figures, the trend and what to watch, for a period with activity. */
function Insights({
  summary,
  period,
}: {
  summary: ProgramSummary;
  /** The period's Transactions filter, so each points figure opens what it counts. */
  period: TransactionsLink;
}) {
  const { slug } = useOrganization();
  const { circulation, engagement, vouchers } = summary;
  // Insights counts confirmed activity only, so its lists do too.
  const confirmed = (type?: TransactionsLink['type']) =>
    transactionsPath(slug, { ...period, type, status: 'confirmed' });
  const reversalShare = share(circulation.reversed, circulation.earned);
  const redeemedShare = share(circulation.redeemed, circulation.earned);
  const activeShare = share(engagement.activeMembers, engagement.enrolledMembers);
  const watch = whatToWatch(summary);
  const trend = summary.dailyTrend.map((day) => ({
    label: dayLabel().format(Date.parse(day.start)),
    detail: fullDay().format(Date.parse(day.start)),
    inflow: day.earned,
    outflow: day.redeemed,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-3">
        <Group
          icon={Coins}
          title={t('insights.insights.points')}
          question={t('insights.insights.pointsQuestion')}
          chart={<RunningTotals days={summary.dailyTrend} />}
        >
          <Figure
            label={t('insights.insights.earned')}
            value={circulation.earned}
            to={confirmed('earn')}
            explanation={t('insights.insights.earnedExplanation')}
          />
          <Figure
            label={t('insights.insights.redeemed')}
            value={circulation.redeemed}
            to={confirmed('redeem')}
            note={
              redeemedShare === null
                ? undefined
                : t('insights.insights.ofPointsEarned', { percent: redeemedShare })
            }
            explanation={t('insights.insights.redeemedExplanation')}
          />
          <Figure
            label={t('insights.insights.netChange')}
            value={circulation.net}
            signed
            to={confirmed()}
            explanation={t('insights.insights.netExplanation')}
          />
          <Figure
            label={t('insights.insights.reversed')}
            value={circulation.reversed}
            to={confirmed('reversal')}
            note={
              reversalShare === null
                ? undefined
                : t('insights.insights.ofPointsEarned', { percent: reversalShare })
            }
            tone={
              reversalShare !== null && reversalShare >= WATCH.reversalPercent
                ? 'warning'
                : undefined
            }
            explanation={t('insights.insights.reversedExplanation')}
          />
        </Group>

        <Group
          icon={UsersThree}
          title={t('insights.insights.members')}
          question={t('insights.insights.membersQuestion')}
          chart={
            <ShareDonut
              label={t('insights.insights.enrolledMembersWhoWereActive')}
              totalCaption={t('insights.insights.enrolledCaption')}
              note={t('insights.insights.worthALookBelowActive', {
                watchBelow: WATCH.activePercent,
              })}
              slices={[
                {
                  label: t('insights.insights.active'),
                  value: Math.min(engagement.activeMembers, engagement.enrolledMembers),
                  color: 'var(--color-primary)',
                },
                {
                  label: t('insights.insights.notActive'),
                  value: Math.max(engagement.enrolledMembers - engagement.activeMembers, 0),
                  color: 'color-mix(in oklab, var(--color-base-content) 20%, transparent)',
                },
              ]}
            />
          }
        >
          <Figure
            label={t('insights.insights.active')}
            value={engagement.activeMembers}
            note={
              activeShare === null
                ? undefined
                : t('insights.insights.ofEveryoneEnrolled', { percent: activeShare })
            }
            explanation={t('insights.insights.activeExplanation')}
          />
          <Figure
            label={t('insights.insights.enrolled')}
            value={engagement.enrolledMembers}
            to={membersPath(slug)}
            explanation={t('insights.insights.enrolledExplanation')}
          />
        </Group>

        <Group
          icon={Ticket}
          title={t('insights.insights.vouchers')}
          question={t('insights.insights.vouchersQuestion')}
          chart={
            <ShareDonut
              label={t('insights.insights.whatHappenedToVouchersInThis')}
              totalCaption={t('insights.insights.vouchersCaption')}
              note={t('insights.insights.worthALookAboveExpired', {
                watchAbove: WATCH.expiredPercent,
              })}
              slices={[
                {
                  label: t('insights.insights.redeemed'),
                  value: vouchers.redeemed,
                  color: 'var(--color-success)',
                },
                {
                  label: t('insights.insights.expiredUnused'),
                  value: vouchers.expiredUnused,
                  color: 'var(--color-warning)',
                },
                {
                  label: t('insights.insights.notUsedYet'),
                  // Redeemed and expired can include vouchers claimed before the period.
                  value: Math.max(vouchers.claimed - vouchers.redeemed - vouchers.expiredUnused, 0),
                  color: 'color-mix(in oklab, var(--color-base-content) 20%, transparent)',
                },
              ]}
            />
          }
        >
          <Figure
            label={t('insights.insights.claimed')}
            value={vouchers.claimed}
            explanation={t('insights.insights.claimedExplanation')}
          />
          <Figure
            label={t('insights.insights.redeemed')}
            value={vouchers.redeemed}
            note={t('insights.insights.ofClaimed', {
              share: percent(share(vouchers.redeemed, vouchers.claimed)),
            })}
            tone="good"
            explanation={t('insights.insights.voucherRedeemedExplanation')}
          />
          <Figure
            label={t('insights.insights.expiredUnused')}
            value={vouchers.expiredUnused}
            note={t('insights.insights.ofClaimed', {
              share: percent(share(vouchers.expiredUnused, vouchers.claimed)),
            })}
            tone={vouchers.expiredUnused > 0 ? 'warning' : undefined}
            explanation={t('insights.insights.expiredExplanation')}
          />
        </Group>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={t('insights.insights.earnedAndRedeemedPerDay')} className="xl:col-span-2">
          <p className="-mt-2 mb-3 text-xs opacity-60">
            {t('insights.insights.earnedAboveTheLineRedeemedBelow')}
          </p>
          <FlowChart
            data={trend}
            label={t('insights.insights.pointsEarnedAndRedeemedPerDay')}
            inflowLabel={t('insights.insights.earned')}
            outflowLabel={t('insights.insights.redeemed')}
            height={240}
            emptyMessage={t('insights.insights.noPointsMovedInThisPeriod')}
          />
        </Card>

        <Card title={t('insights.insights.whatToWatch')}>
          {watch.length ? (
            <ul className="flex flex-col gap-3">
              {watch.map((item) => (
                <li key={item.text} className="flex items-start gap-2 text-sm">
                  {item.tone === 'warning' ? (
                    <Warning
                      size={18}
                      weight="fill"
                      className="mt-0.5 shrink-0 text-warning"
                      aria-hidden
                    />
                  ) : (
                    <Info
                      size={18}
                      weight="fill"
                      className="mt-0.5 shrink-0 text-info"
                      aria-hidden
                    />
                  )}
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-start gap-2 text-sm">
              <CheckCircle
                size={18}
                weight="fill"
                className="mt-0.5 shrink-0 text-success"
                aria-hidden
              />
              {t('insights.insights.nothingStandsOutInThisPeriod')}
            </p>
          )}
          <p className="mt-4 text-xs opacity-55">
            {t('insights.insights.rulesOfThumbNotTargetsEach')}
          </p>
        </Card>
      </div>
    </div>
  );
}

const PERIOD_PARAMS = ['range', 'from', 'to'] as const;

/**
 * Program insights: whether the loyalty program is working, for the Owner and Business Developers
 * alike. Every figure comes from one Core summary for the chosen period and counts confirmed
 * activity only. The period sits in the address (`range`, or custom `from`/`to` days), so Back
 * from a Transactions link returns to it.
 */
export default function InsightsPage() {
  const url = useUrlFilters(PERIOD_PARAMS);
  // A preset counts back from when it was picked: fixed between renders, so the read keeps one key.
  const [now, setNow] = useState(() => Date.now());
  const customRange =
    url.values.from && url.values.to && customPeriod(url.values.from, url.values.to).period
      ? { from: url.values.from, to: url.values.to }
      : null;
  const preset: PeriodPreset | 'custom' = customRange
    ? 'custom'
    : (PERIOD_PRESETS.find((option) => option.value === url.values.range)?.value ?? DEFAULT_PRESET);
  const period: Period = customRange
    ? customPeriod(customRange.from, customRange.to).period!
    : presetPeriod(preset as PeriodPreset, now);
  const insights = useProgramInsights(period);
  useTellAssistant(
    t('insights.insights.periodFromFromToTo', {
      from: period.from,
      to: period.to,
    }),
    t('insights.insights.periodRange', {
      from: fullDay().format(Date.parse(period.from)),
      to: fullDay().format(Date.parse(period.to) - 1),
    }),
  );
  // Core's summary answers whatever the program's state, with zeros when nothing happened. The
  // budget read answers 404 when there is no *active* program: none yet, a paused one, or one
  // without a budget. So it only explains an empty period, and never hides figures that exist.
  const budget = useIssuanceBudget();
  const inactive = isNoProgram(budget.error);
  const summary = insights.data;
  const active = summary ? hasActivity(summary) : false;

  return (
    <>
      <PageHeader
        title={t('insights.insights.insights')}
        description={
          summary
            ? t('insights.insights.isYourLoyaltyProgramWorkingConfirmed2', {
                value: fullDay().format(Date.parse(summary.from)),
                value2: fullDay().format(Date.parse(summary.to) - 1),
              })
            : t('insights.insights.isYourLoyaltyProgramWorkingConfirmed')
        }
      />

      <PeriodPicker
        preset={preset}
        customRange={customRange}
        onPreset={(next) => {
          setNow(Date.now());
          url.set({ range: next === DEFAULT_PRESET ? '' : next, from: '', to: '' });
        }}
        onCustom={(next) => url.set({ range: '', from: next.from, to: next.to })}
      />

      {insights.error ? (
        <ErrorState error={insights.error} onRetry={() => void insights.refetch()} />
      ) : !summary || insights.isPlaceholderData ? (
        <Loader
          variant="loading2"
          size="lg"
          showLabel
          label={t('insights.insights.loadingInsights')}
          block
          className="min-h-64"
        />
      ) : (
        <div className="animate-reveal">
          {active ? (
            <>
              {inactive && (
                <p role="status" className="alert alert-info alert-soft mb-4 text-sm">
                  <Info size={18} aria-hidden />
                  {t('insights.insights.yourProgramIsntActiveRightNow')}
                </p>
              )}
              <Insights summary={summary} period={periodLink(preset, period)} />
            </>
          ) : budget.isPending ? (
            // An empty period: wait for the program's state to say why, so the message doesn't
            // change under the reader.
            <Loader variant="loading2" size="lg" block className="min-h-64" />
          ) : (
            <Card>
              {inactive ? (
                <EmptyState
                  icon={ChartLineUp}
                  title={t('insights.insights.noActiveLoyaltyProgram')}
                  description={t('insights.insights.insightsAppearOnceYourProgramIs')}
                />
              ) : (
                <EmptyState
                  icon={ChartLineUp}
                  title={t('insights.insights.noActivityInThisPeriod')}
                  description={t('insights.insights.noPointsMovedNoMemberWas')}
                />
              )}
            </Card>
          )}
        </div>
      )}

      {/* Its own window around today, whatever the period: shown while the program is active. */}
      {!inactive && !budget.isPending && (
        <div className="mt-6">
          <PointsExpirySection />
        </div>
      )}
    </>
  );
}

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
import { FlowChart } from '@octap/shared/components/charts';
import { Button, DateField } from '@octap/shared/components';
import { Segmented } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState, PageHeader } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useTellAssistant } from '@/app/assistant/hooks/usePageShowing';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { membersPath, transactionsPath, type TransactionsLink } from '@/app/organization/utils';
import { isNoProgram, useIssuanceBudget } from '@/app/dashboard/hooks/useDashboardData';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import {
  customPeriod,
  DEFAULT_PRESET,
  hasActivity,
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
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-sm opacity-70">{label}</dt>
      <dd
        className={cn('text-2xl font-bold tracking-tight tabular-nums', {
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
      <dd className="mt-1 text-xs opacity-55">{explanation}</dd>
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
  /** A small chart under the figures, showing how they relate. */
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
      <p className="-mt-2 mb-4 text-sm opacity-60">{question}</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">{children}</dl>
      {chart && <div className="mt-5 border-t border-base-300 pt-4">{chart}</div>}
    </Card>
  );
}

/**
 * One share as a bar out of 100%, with a tick where it becomes worth a look (the "What to watch"
 * rule of thumb). The figures above carry the numbers; this shows at a glance how far along it is.
 */
function ShareMeter({
  label,
  value,
  watchBelow,
}: {
  label: string;
  value: number | null;
  /** Below this percent, "What to watch" flags it. */
  watchBelow: number;
}) {
  if (value === null) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="opacity-70">{label}</span>
        <span className="font-semibold tabular-nums">{value}%</span>
      </div>
      <div
        role="img"
        aria-label={t('insights.insights.labelValueWorthALookBelow', {
          label: label,
          value: value,
          watchBelow: watchBelow,
        })}
        className="relative h-2 rounded-full bg-base-300"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
          // The share itself, so a dynamic width.
          style={{ width: `${Math.min(value, 100)}%` }}
        />
        <span
          aria-hidden
          className="absolute -inset-y-1 w-0.5 rounded-full bg-base-content/45"
          style={{ left: `${watchBelow}%` }}
        />
      </div>
      <p className="text-xs opacity-55">
        {t('insights.insights.worthALookBelowWatchbelowAt', {
          watchBelow: watchBelow,
        })}
      </p>
    </div>
  );
}

/** One part of a {@link SplitBar}. Colours are the status ones the figures already use. */
interface Part {
  label: string;
  value: number;
  className: string;
}

/** How a whole splits into a few parts, as one bar with a legend of counts under it. */
function SplitBar({ label, parts }: { label: string; parts: Part[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (!total) return null;
  const pct = (value: number) => Math.round((value / total) * 100);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs opacity-70">{label}</p>
      <div
        role="img"
        aria-label={`${label}: ${parts.map((part) => `${part.label} ${fmtNumber(part.value)}`).join(', ')}.`}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <div
              key={part.label}
              title={`${part.label}: ${fmtNumber(part.value)} (${pct(part.value)}%)`}
              className={cn('h-full transition-[flex-grow] duration-500 ease-out', part.className)}
              // Each part's share of the bar, so a dynamic size.
              style={{ flexGrow: part.value }}
            />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', part.className)} />
            <span className="opacity-70">{part.label}</span>
            <span className="font-semibold tabular-nums">{pct(part.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The period: quick choices, or two dates. */
function PeriodPicker({
  preset,
  onPreset,
  onCustom,
}: {
  preset: PeriodPreset | 'custom';
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (period: Period) => void;
}) {
  // Read once when the picker mounts, not on every render.
  const [today] = useState(() => isoDay(Date.now()));
  const [custom, setCustom] = useState(preset === 'custom');
  const [first, setFirst] = useState(() => isoDay(Date.now() - 29 * 86_400_000));
  const [last, setLast] = useState(today);
  const checked = customPeriod(first, last);

  return (
    // A row of its own under the heading: the quick choices, then, for Custom, the two dates
    // opening to their right. On a narrow screen the dates wrap onto the next line.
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
        <form
          className="animate-reveal flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (checked.period) onCustom(checked.period);
          }}
        >
          <DateField
            label={t('insights.insights.from')}
            labelClassName="sr-only"
            size="sm"
            className="w-40"
            value={first}
            max={last}
            onValueChange={setFirst}
          />
          <span className="text-sm opacity-60">{t('insights.insights.to')}</span>
          <DateField
            label={t('insights.insights.to2')}
            labelClassName="sr-only"
            size="sm"
            className="w-40"
            value={last}
            min={first}
            max={today}
            onValueChange={setLast}
          />
          <Button type="submit" className="btn-primary btn-sm" disabled={!checked.period}>
            {t('insights.insights.apply')}
          </Button>
          {checked.error && (
            <p role="alert" className="text-xs text-error">
              {checked.error}
            </p>
          )}
        </form>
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-3">
        <Group
          icon={Coins}
          title={t('insights.insights.points')}
          question={t('insights.insights.pointsQuestion')}
          chart={
            <ShareMeter
              label={t('insights.insights.pointsEarnedThatWereRedeemed')}
              value={redeemedShare}
              watchBelow={WATCH.redeemedPercent}
            />
          }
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
            <ShareMeter
              label={t('insights.insights.enrolledMembersWhoWereActive')}
              value={activeShare}
              watchBelow={WATCH.activePercent}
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
            <SplitBar
              label={t('insights.insights.whatHappenedToVouchersInThis')}
              parts={[
                {
                  label: t('insights.insights.redeemed'),
                  value: vouchers.redeemed,
                  className: 'bg-success',
                },
                {
                  label: t('insights.insights.expiredUnused'),
                  value: vouchers.expiredUnused,
                  className: 'bg-warning',
                },
                {
                  label: t('insights.insights.notUsedYet'),
                  // Redeemed and expired can include vouchers claimed before the period.
                  value: Math.max(vouchers.claimed - vouchers.redeemed - vouchers.expiredUnused, 0),
                  className: 'bg-base-content/20',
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

      <div className="grid gap-4 xl:grid-cols-3">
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

/**
 * Program insights (OCT-351): whether the loyalty program is working, for the Owner and Business
 * Developers alike. Every figure comes from one Core summary for the chosen period and counts
 * confirmed activity only.
 */
export default function InsightsPage() {
  const [preset, setPreset] = useState<PeriodPreset | 'custom'>(DEFAULT_PRESET);
  const [period, setPeriod] = useState<Period>(() => presetPeriod(DEFAULT_PRESET));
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
        onPreset={(next) => {
          setPreset(next);
          setPeriod(presetPeriod(next));
        }}
        onCustom={(next) => {
          setPreset('custom');
          setPeriod(next);
        }}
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
    </>
  );
}

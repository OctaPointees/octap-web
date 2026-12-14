import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Menu } from '@base-ui/react/menu';
import { Check } from 'phosphor-react';
import type { ProgramAnalyticsDay } from '@octap/internal-sdk';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { ACTIVITY_DAYS, dayKey, lastDays, useDailyActivity } from '../hooks/useDailyActivity';
import { dateFormat, t } from '@octap/shared/i18n';

/** Sixteen columns by four rows, oldest at the top left, today at the bottom right. */
const COLUMNS = 16;
/** The days the shared activity request loads, 16 columns of 4. */
const DAYS = ACTIVITY_DAYS;

type Mode = 'net' | 'moved';

const MODES: { value: Mode; label: string }[] = [
  {
    value: 'net',
    get label() {
      return t('transactions.activityHeatmap.earnedAndRedeemed');
    },
  },
  {
    value: 'moved',
    get label() {
      return t('transactions.activityHeatmap.pointsMoved');
    },
  },
];

const menuItem =
  'flex cursor-pointer items-center gap-2.5 rounded-field px-3 py-2 text-sm outline-none data-highlighted:bg-base-200';

const dayLabel = () =>
  dateFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
/** The tooltip's heading, such as "12 Aug 2026". */
const tooltipDate = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Where the hovered or focused square is on screen. The tooltip is drawn over the whole page, so
 * sticky bars can't cover it, above the square, or below it when there isn't room above.
 */
type Hovered = { time: number; rect: DOMRect; alignEnd: boolean };

/** Room the tooltip needs above a square, with the sticky toolbar's height to spare. */
const ROOM_ABOVE = 180;

/** A signed figure, without a sign on zero. */
const signed = (sign: '+' | '-', value: number) =>
  value ? `${sign}${fmtNumber(value)}` : fmtNumber(0);

/** One line of the tooltip: a name on the left, its figure on the right. */
function TooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-center justify-between gap-6">
      <span className="opacity-80">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </p>
  );
}

/** The empty color of a square with no activity. */
const EMPTY_SQUARE = 'color-mix(in oklab, var(--color-base-content) 7%, transparent)';

/** Delay between one diagonal of the loading grid and the next, as in Loading V2. */
const WAVE_STEP_MS = 100;

/**
 * The grid while it loads, animated like useAnimations' Loading V2 (`animate-pixel-wave`): a
 * primary square grows out of each empty one and shrinks away, in a wave that starts at the
 * top-left corner and crosses the grid diagonally. Under reduced motion the squares stay full.
 */
function HeatmapSkeleton() {
  return (
    <div
      role="status"
      aria-label={t('transactions.activityHeatmap.loadingRecentActivity')}
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${COLUMNS}, 1.5rem)` }}
    >
      {Array.from({ length: DAYS }, (_, index) => {
        const diagonal = (index % COLUMNS) + Math.floor(index / COLUMNS);
        return (
          <span
            key={index}
            aria-hidden
            className="size-6 rounded-[5px]"
            style={{ backgroundColor: 'transparent' }}
          >
            <span
              className="block size-full animate-pixel-wave rounded-[5px] motion-reduce:animate-none"
              style={{
                backgroundColor: 'color-mix(in oklab, var(--color-primary) 55%, transparent)',
                animationDelay: `${diagonal * WAVE_STEP_MS}ms`,
              }}
            />
          </span>
        );
      })}
    </div>
  );
}

/**
 * How strongly a day is colored, 0 (nothing) to 1 (the busiest day shown). Stepped into five
 * shades, so neighbouring days are easy to tell apart.
 */
const shade = (value: number, max: number) =>
  value && max ? Math.ceil((Math.abs(value) / max) * 4) / 4 : 0;

/**
 * The organization's points activity over the last 64 days, a square per day. "Earned and redeemed"
 * colors a day magenta when more was earned than redeemed and indigo when the reverse; "Points moved"
 * colors it by everything earned and redeemed together. The mode is the underlined link below.
 */
export function ActivityHeatmap({
  selectedDay = null,
  onSelectDay,
  className,
}: {
  /** The day the table is filtered to, outlined. */
  selectedDay?: number | null;
  /** Filters the table to a day (midnight UTC) when its square is clicked. */
  onSelectDay?: (day: number) => void;
  className?: string;
}) {
  const [mode, setMode] = useState<Mode>('net');
  const days = lastDays(DAYS);
  const today = days.at(-1)!;
  const activity = useDailyActivity();
  const valueOf = (day?: ProgramAnalyticsDay) =>
    !day ? 0 : mode === 'net' ? day.earned - day.redeemed : day.earned + day.redeemed;
  const max = Math.max(
    0,
    ...days.map((time) => Math.abs(valueOf(activity.data?.get(dayKey(time))))),
  );
  const modeLabel = MODES.find((option) => option.value === mode)!.label;
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const hoveredDay = hovered && activity.data?.get(dayKey(hovered.time));
  const show = (event: { currentTarget: HTMLElement }, time: number, index: number) =>
    setHovered({
      time,
      rect: event.currentTarget.getBoundingClientRect(),
      // The last columns open the tooltip leftwards, so it stays on screen at the page's edge.
      alignEnd: index % COLUMNS >= COLUMNS - 4,
    });
  // The tooltip is fixed to the screen, so it would drift from its square on scroll: hide it.
  useEffect(() => {
    if (!hovered) return;
    const hide = () => setHovered(null);
    window.addEventListener('scroll', hide, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', hide, { capture: true });
  }, [hovered]);
  const below = !!hovered && hovered.rect.top < ROOM_ABOVE;

  return (
    // No card around it: it sits on the page background like the heading beside it. Never wider
    // than its column: on a phone the 16 columns scroll sideways inside it.
    <div className={cn('flex w-fit max-w-full flex-col gap-3 overflow-x-auto p-2', className)}>
      {activity.error ? (
        <div className="flex h-24 w-96 max-w-full flex-col items-center justify-center gap-2 text-sm">
          <p className="opacity-70">
            {t('transactions.activityHeatmap.couldntLoadRecentActivity')}
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => void activity.refetch()}
          >
            {t('transactions.activityHeatmap.tryAgain')}
          </button>
        </div>
      ) : !activity.data ? (
        <HeatmapSkeleton />
      ) : (
        <div
          role="list"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${COLUMNS}, 1.5rem)` }}
          onMouseLeave={() => setHovered(null)}
        >
          {hovered &&
            createPortal(
              <div
                aria-hidden
                className="pointer-events-none fixed z-100 min-w-44 rounded-box bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg transition-all"
                style={{
                  left: hovered.rect.left + hovered.rect.width / 2,
                  top: below ? hovered.rect.bottom + 8 : hovered.rect.top - 8,
                  transform: `translate(${hovered.alignEnd ? 'calc(-100% + 0.75rem)' : '-0.75rem'}, ${below ? '0' : '-100%'})`,
                }}
              >
                <p className="mb-1.5 text-sm font-semibold">{tooltipDate().format(hovered.time)}</p>
                <TooltipRow
                  label={t('transactions.activityHeatmap.earned')}
                  value={signed('+', hoveredDay?.earned ?? 0)}
                />
                <TooltipRow
                  label={t('transactions.activityHeatmap.redeemed')}
                  value={signed('-', hoveredDay?.redeemed ?? 0)}
                />
                <TooltipRow
                  label={t('transactions.activityHeatmap.totalMoved')}
                  value={fmtNumber((hoveredDay?.earned ?? 0) + (hoveredDay?.redeemed ?? 0))}
                />
              </div>,
              document.body,
            )}
          {days.map((time, index) => {
            const day = activity.data.get(dayKey(time));
            const value = valueOf(day);
            const strength = shade(value, max);
            const color =
              mode === 'moved'
                ? 'var(--color-primary)'
                : value < 0
                  ? 'var(--color-accent)'
                  : 'var(--color-primary)';
            const summary = t('transactions.activityHeatmap.timeEarnedValueRedeemedValue2', {
              time: dayLabel().format(time),
              value: fmtNumber(day?.earned ?? 0),
              value2: fmtNumber(day?.redeemed ?? 0),
            });
            const style = {
              // Mixed with transparent, so the page background shows through in both themes.
              backgroundColor: strength
                ? `color-mix(in oklab, ${color} ${Math.round(strength * 70) + 20}%, transparent)`
                : EMPTY_SQUARE,
            };
            // Without `onSelectDay` (the dashboard) a square only shows its day: not a button.
            if (!onSelectDay)
              return (
                <span
                  key={time}
                  role="listitem"
                  aria-label={summary}
                  onMouseEnter={(event) => show(event, time, index)}
                  className={cn(
                    'size-6 rounded-[5px]',
                    time === today && 'ring-1 ring-base-content/50',
                  )}
                  style={style}
                />
              );
            return (
              <button
                key={time}
                type="button"
                role="listitem"
                aria-label={t('transactions.activityHeatmap.summaryShowThisDaysTransactions', {
                  summary: summary,
                })}
                aria-pressed={time === selectedDay}
                onClick={() => onSelectDay(time)}
                onMouseEnter={(event) => show(event, time, index)}
                onFocus={(event) => show(event, time, index)}
                onBlur={() => setHovered(null)}
                className={cn(
                  'outline-0 size-6 cursor-pointer rounded-[5px] transition-transform hover:outline-2 focus-visible:ring-2 focus-visible:ring-primary',
                  time === today && 'ring-1 ring-base-content/50',
                  time === selectedDay && 'ring-2 ring-base-content',
                )}
                style={style}
              />
            );
          })}
        </div>
      )}

      <p className="text-sm text-right">
        <Menu.Root>
          <Menu.Trigger className="cursor-pointer font-medium underline underline-offset-4 decoration-base-content/40 hover:decoration-base-content outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm">
            {modeLabel}
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="start" className="z-50">
              <Menu.Popup className="min-w-48 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg outline-none">
                <Menu.RadioGroup value={mode} onValueChange={(value) => setMode(value as Mode)}>
                  {MODES.map((option) => (
                    <Menu.RadioItem
                      key={option.value}
                      value={option.value}
                      className={menuItem}
                      closeOnClick
                    >
                      <span className="flex size-4 items-center justify-center">
                        <Menu.RadioItemIndicator>
                          <Check size={14} aria-hidden />
                        </Menu.RadioItemIndicator>
                      </span>
                      {option.label}
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <span className="opacity-60">
          {t('transactions.activityHeatmap.lastDaysDays', {
            DAYS: DAYS,
          })}
        </span>
      </p>
    </div>
  );
}

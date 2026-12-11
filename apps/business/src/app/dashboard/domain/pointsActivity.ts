import type { CandlePoint, FlowPoint } from '@octap/shared/components/charts';
import type { DayActivity } from '@/app/transactions/hooks/useDailyActivity';
import { dateFormat } from '@octap/shared/i18n';

/** How many days the bar and candle charts cover: the end of the activity the heatmap loads. */
export const CHART_DAYS = 30;

const axisDay = () =>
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

/** Each day's points earned (in) and redeemed (out). */
export function flowPoints(days: DayActivity[]): FlowPoint[] {
  return days.map((day) => ({
    label: axisDay().format(day.time),
    detail: fullDay().format(day.time),
    inflow: day.earned,
    outflow: day.redeemed,
  }));
}

/**
 * A candle per day for how far points outstanding have moved since the first day shown: open is
 * the running net before the day, close after it. Core gives daily totals, not the order within a
 * day, so the day's real high and low aren't known: the candles have bodies and no wicks. Core's
 * net also counts reversals, which daily totals don't include, so this is earned minus redeemed.
 */
export function netCandles(days: DayActivity[]): CandlePoint[] {
  let running = 0;
  return days.map((day) => {
    const open = running;
    running += day.earned - day.redeemed;
    return {
      label: axisDay().format(day.time),
      detail: fullDay().format(day.time),
      open,
      close: running,
      high: Math.max(open, running),
      low: Math.min(open, running),
    };
  });
}

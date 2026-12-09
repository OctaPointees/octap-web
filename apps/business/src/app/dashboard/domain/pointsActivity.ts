import type { FlowPoint, LinePoint } from '@octap/shared/components/charts';
import type { DayActivity } from '@/app/transactions/hooks/useDailyActivity';

/** How many days the bar and line charts cover: the end of the activity the heatmap loads. */
export const CHART_DAYS = 30;

const axisDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const fullDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Each day's points earned (in) and redeemed (out). */
export function flowPoints(days: DayActivity[]): FlowPoint[] {
  return days.map((day) => ({
    label: axisDay.format(day.time),
    detail: fullDay.format(day.time),
    inflow: day.earned,
    outflow: day.redeemed,
  }));
}

/**
 * How far points outstanding have moved since the first day shown, at the end of each day: the
 * running total of earned minus redeemed. Core's net also counts reversals, which daily totals
 * don't include, so this is earned minus redeemed.
 */
export function netLine(days: DayActivity[]): LinePoint[] {
  let running = 0;
  return days.map((day) => {
    running += day.earned - day.redeemed;
    return { label: axisDay.format(day.time), detail: fullDay.format(day.time), value: running };
  });
}

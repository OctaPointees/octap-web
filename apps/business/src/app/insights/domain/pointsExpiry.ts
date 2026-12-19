import type { ConsoleAnalyticsPointsExpiryReportResponse } from '@octap/internal-sdk';
import { dateFormat } from '@octap/shared/i18n';

export type PointsExpiryReport = ConsoleAnalyticsPointsExpiryReportResponse;
export type ExpiryBucket = PointsExpiryReport['bucket'];

const DAY_MS = 86_400_000;
/** Days either side of now each grouping shows: a month of days, a quarter of weeks, half a year of months. */
const SPAN_DAYS: Record<ExpiryBucket, number> = { DAY: 30, WEEK: 84, MONTH: 183 };

/** The report's window around `now`, from the start of the hour so the query key holds still. */
export function expiryWindow(bucket: ExpiryBucket, now: number) {
  const hour = Math.floor(now / 3_600_000) * 3_600_000;
  const span = SPAN_DAYS[bucket] * DAY_MS;
  return { from: new Date(hour - span).toISOString(), to: new Date(hour + span).toISOString() };
}

const formatOf = (bucket: ExpiryBucket, timeZone: string) =>
  dateFormat(
    bucket === 'MONTH'
      ? { month: 'short', year: 'numeric', timeZone }
      : { day: 'numeric', month: 'short', timeZone },
  );

/**
 * The chart's bars: what expired in each past period, what expires in each one to come, labelled in
 * the organization's time zone, and the label of the period holding now (the Today line).
 */
export function expiryBars(report: PointsExpiryReport) {
  const format = formatOf(report.bucket, report.timeZone);
  const now = Date.parse(report.now);
  let today: string | null = null;
  const data = report.series.map((period, index) => {
    const label = format.format(Date.parse(period.start));
    const next = report.series[index + 1];
    const end = next ? Date.parse(next.start) : Date.parse(report.to);
    if (Date.parse(period.start) <= now && now < end) today = label;
    return { label, values: [period.expired, period.expiring] };
  });
  return { data, today };
}

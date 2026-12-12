import type { RequestLogPeriod } from '@octap/shared/request-log';
import { dateFormat, t } from '@octap/shared/i18n';

const HOUR_MS = 3_600_000;

/** The windows to pick from. Calls are kept 30 days, so none reaches further. */
export const PERIODS = [
  {
    value: '1h',
    get label() {
      return t('request-log.requestLog.periodHour1');
    },
    ms: HOUR_MS,
  },
  {
    value: '24h',
    get label() {
      return t('request-log.requestLog.periodHours24');
    },
    ms: 24 * HOUR_MS,
  },
  {
    value: '7d',
    get label() {
      return t('request-log.requestLog.periodDays7');
    },
    ms: 7 * 24 * HOUR_MS,
  },
  {
    value: '30d',
    get label() {
      return t('request-log.requestLog.periodDays30');
    },
    ms: 30 * 24 * HOUR_MS,
  },
] as const;

export type PeriodValue = (typeof PERIODS)[number]['value'];

/** The last stretch of the chosen length, up to now. */
export function periodOf(value: PeriodValue, now = Date.now()): RequestLogPeriod {
  const { ms } = PERIODS.find((period) => period.value === value) ?? PERIODS[1];
  return { from: new Date(now - ms).toISOString(), to: new Date(now).toISOString() };
}

const timeFormat = () => dateFormat({ hour: '2-digit', minute: '2-digit' });
const dayFormat = () => dateFormat({ day: 'numeric', month: 'short' });
const momentFormat = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

/** A chart bucket's label: the time for short windows, the day for long ones. */
export const fmtBucket = (iso: string, interval: string) =>
  (interval === '1d' ? dayFormat : timeFormat)().format(Date.parse(iso));

/** "5 Dec, 14:02:09", to the second: calls come close together. */
export const fmtMoment = (iso: string) => momentFormat().format(Date.parse(iso));

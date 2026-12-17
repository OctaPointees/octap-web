import { vi } from 'date-fns/locale';
import { currentLanguage, t } from './language';

/**
 * Numbers, money and dates written the way the page's language reads them. The values never change:
 * money stays in đồng. Thousands are grouped with dots in both languages (`1.500`, `30.000 ₫`), the
 * way OctaP writes every amount; the decimal mark is the language's own (`3.4%` in English, `3,4%`
 * in Vietnamese). Dates follow the language: `11 Dec 2026`, `11 thg 12, 2026`.
 */
const vietnamese = () => currentLanguage() === 'vi';
export const numberLocale = () => (vietnamese() ? 'vi-VN' : 'en-US');
export const dateLocale = () => (vietnamese() ? 'vi-VN' : 'en-GB');

/** What the number helpers hand out: only `format`, so every caller gets the dot grouping. */
export interface NumberFormat {
  format(value: number | bigint): string;
}

const numberFormats = new Map<string, NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * A number format for the page's language, made once per language and options. Its thousands
 * separator is a dot, except in a number with a decimal point (English): that one keeps the
 * language's own groups, so 1234.5 reads `1,234.5`, not `1.234.5`.
 */
export function numberFormat(options: Intl.NumberFormatOptions = {}, locale = numberLocale()) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = numberFormats.get(key);
  if (!format)
    numberFormats.set(key, (format = withDotGroups(new Intl.NumberFormat(locale, options))));
  return format;
}

function withDotGroups(intl: Intl.NumberFormat): NumberFormat {
  return {
    format: (value) => {
      const parts = intl.formatToParts(value);
      // A decimal point already in the number ("1,234.5" in English) keeps the language's own
      // groups: "1.234.5" would read two ways.
      if (parts.some((part) => part.type === 'decimal' && part.value === '.'))
        return parts.map((part) => part.value).join('');
      return parts.map((part) => (part.type === 'group' ? '.' : part.value)).join('');
    },
  };
}

/** An `Intl.DateTimeFormat` for the page's language, made once per language and options. */
export function dateFormat(options: Intl.DateTimeFormatOptions = {}, locale = dateLocale()) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = dateFormats.get(key);
  if (!format) dateFormats.set(key, (format = new Intl.DateTimeFormat(locale, options)));
  return format;
}

/** Money in đồng, written the Vietnamese way in both languages (`30.000 ₫`). */
const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

export const fmt = {
  number: (n: number) => numberFormat().format(Math.round(n)),
  decimal: (n: number, digits = 1) => numberFormat({ maximumFractionDigits: digits }).format(n),
  compact: (n: number) => numberFormat({ notation: 'compact', maximumFractionDigits: 1 }).format(n),
  vnd: (n: number) => vnd.format(n),
  percent: (n: number, digits = 1) =>
    numberFormat({
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(n),
  date: (iso: string | number | Date) =>
    dateFormat({ day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso)),
  dateTime: (iso: string | number | Date) =>
    dateFormat({ day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso),
    ),
};

/**
 * How long ago (or how soon) a moment is: `5m ago`, `2h from now` in English, `5 phút trước`,
 * `2 giờ nữa` in Vietnamese. After a month, the date.
 */
export function fmtRelative(iso: string | number | Date, now = Date.now()) {
  const diff = now - new Date(iso).getTime();
  const abs = Math.abs(diff);
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;
  if (abs >= 30 * day) return fmt.date(iso);
  if (abs < min) return t('format.relative.justNow');
  const [n, unit] =
    abs < hour ? [abs / min, 'minutes'] : abs < day ? [abs / hour, 'hours'] : [abs / day, 'days'];
  return t(`format.relative.${unit}${diff >= 0 ? 'Ago' : 'FromNow'}`, { n: Math.round(n) });
}

/**
 * The `locale` option for date-fns (`formatDistanceToNow`, `format` with month or day names), so
 * "3 days ago" reads "3 ngày trước" in Vietnamese. English is date-fns' default.
 */
export const dateFnsLocale = () => (vietnamese() ? vi : undefined);

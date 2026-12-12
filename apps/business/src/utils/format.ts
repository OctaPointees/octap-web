import { fmt, fmtRelative as relative } from '@octap/shared/i18n';

// Numbers and dates follow the page's language (`@octap/shared/i18n`); money is in đồng either way.
export const fmtNumber = (n: number) => fmt.number(n);
export const fmtCompact = (n: number) => fmt.compact(n);
export const fmtVnd = (n: number) => fmt.vnd(n);
export const fmtCompactVnd = (n: number) => `${fmt.compact(n)} ₫`;
export const fmtDate = (iso: string) => fmt.date(iso);
export const fmtDateTime = (iso: string) => fmt.dateTime(iso);
export const fmtPercent = (n: number, digits = 1) => fmt.percent(n, digits);
export const fmtSui = (mist: number) => `${(mist / 1e9).toFixed(4)} SUI`;

export const fmtRelative = (iso: string) => relative(iso);

export function toTitle(s: string) {
  return s.replace(/[_.-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

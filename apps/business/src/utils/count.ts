import { fmt, t } from '@octap/shared/i18n';

/**
 * A number with its noun, in the page's language: `countOf(3, 'voucher')` reads "3 vouchers" in
 * English and "3 voucher" in Vietnamese. Each noun is a pair of keys under `common.count`.
 */
export type CountNoun =
  | 'voucher'
  | 'draft'
  | 'liveVoucher'
  | 'delivery'
  | 'point'
  | 'purchase'
  | 'organization'
  | 'lookup'
  | 'time'
  | 'day'
  | 'month'
  | 'member'
  | 'copy'
  | 'row'
  | 'import'
  | 'campaign'
  | 'level'
  | 'key'
  | 'endpoint'
  | 'event'
  | 'transaction'
  | 'item'
  | 'boostedEarn'
  | 'field'
  | 'notification';

export const countOf = (n: number, noun: CountNoun) =>
  t(`common.count.${noun}`, { count: n, n: fmt.number(n) });

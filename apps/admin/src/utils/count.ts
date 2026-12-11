import { fmt, t } from '@octap/shared/i18n';

/** Things the back-office counts, each with its English singular and plural in `common.count`. */
export type CountNoun = 'month' | 'day' | 'point' | 'member' | 'organization';

/** "1 month", "3 months", "3 tháng": the number in the page's language with the right word. */
export const countOf = (n: number, noun: CountNoun) =>
  t(`common.count.${noun}`, { count: n, n: fmt.number(n) });

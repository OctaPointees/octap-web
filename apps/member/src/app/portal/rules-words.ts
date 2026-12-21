import type { MemberPortalProgramRules, MemberPortalRules } from '@octap/internal-sdk';
import { formatDay } from '@/app/receipts/receipt-words';
import { fmt, numberFormat, t } from '@octap/shared/i18n';

/**
 * A shop's rules in plain words: what a purchase earns, what a point is worth, and when points
 * expire. An announced change reads as "From 1 Feb 2027, …", one sentence per rule it changes.
 */

/** "5%" from 500 basis points; "2.5%" keeps the decimal only when there is one. */
const percentOf = (earnBps: number) =>
  numberFormat({ style: 'percent', maximumFractionDigits: 2 }).format(earnBps / 10000);

/** "5% back on purchases". */
export const earnLine = (rules: MemberPortalRules) =>
  t('portal.rules.earn', { percent: percentOf(rules.earnBps) });

/** "1 point = 100 ₫ off". */
export const pointValueRule = (rules: MemberPortalRules) =>
  t('portal.rules.pointValue', { value: fmt.vnd(rules.pointValueVnd) });

/** "Points expire after 12 months", "… after 90 days", or "Points never expire". */
export function expiryLine(rules: MemberPortalRules): string {
  if (rules.expiryMonths !== null)
    return t('portal.rules.expiresAfterMonths', { count: rules.expiryMonths });
  if (rules.expiryDays !== null)
    return t('portal.rules.expiresAfterDays', { count: rules.expiryDays });
  return t('portal.rules.neverExpire');
}

/** The rules in force, one line each. */
export const rulesInForce = (rules: MemberPortalRules) => [
  earnLine(rules),
  pointValueRule(rules),
  expiryLine(rules),
];

const sameExpiry = (a: MemberPortalRules, b: MemberPortalRules) =>
  a.expiryMonths === b.expiryMonths && a.expiryDays === b.expiryDays;

/** One announced change: its day and a sentence for each rule it changes. */
export interface UpcomingChange {
  effectiveAt: string;
  sentences: string[];
}

/**
 * Each announced change compared with the rules before it (the ones in force, then the previous
 * change), so a second change names only what it changes again. A change that changes nothing a
 * member reads is left out.
 */
export function upcomingChanges(rules: MemberPortalProgramRules): UpcomingChange[] {
  const out: UpcomingChange[] = [];
  let before: MemberPortalRules = rules.current;
  for (const next of rules.upcoming) {
    const day = formatDay(next.effectiveAt);
    const sentences: string[] = [];
    if (next.earnBps !== before.earnBps)
      sentences.push(
        t('portal.rules.from.earn', {
          day,
          percent: percentOf(next.earnBps),
          now: percentOf(before.earnBps),
        }),
      );
    if (next.pointValueVnd !== before.pointValueVnd)
      sentences.push(
        t('portal.rules.from.pointValue', {
          day,
          value: fmt.vnd(next.pointValueVnd),
          now: fmt.vnd(before.pointValueVnd),
        }),
      );
    if (!sameExpiry(next, before))
      sentences.push(
        next.expiryMonths !== null
          ? t('portal.rules.from.expiresAfterMonths', { day, count: next.expiryMonths })
          : next.expiryDays !== null
            ? t('portal.rules.from.expiresAfterDays', { day, count: next.expiryDays })
            : t('portal.rules.from.neverExpire', { day }),
      );
    if (sentences.length) out.push({ effectiveAt: next.effectiveAt, sentences });
    before = next;
  }
  return out;
}

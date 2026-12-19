import type { MemberPortalActivity, MemberPortalVoucher } from '@octap/internal-sdk';
import { points } from '@/app/receipts/receipt-words';
import { dateFormat, fmt, t } from '@octap/shared/i18n';

/**
 * The portal in plain words. Money reads like the console ("400.000 ₫"), points like "1,240
 * points", and dates in Vietnam's time ("15 Dec").
 */

const VIETNAM = 'Asia/Ho_Chi_Minh';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The second reminder: from here on, a reminder counts the days left. */
export const LAST_WEEK_DAYS = 7;
/** "Soon" (decided 2026-12-09): ending within 30 days. Core sends points in this window only. */
export const SOON_DAYS = 30;
/** A line still verifying past this reads "Taking longer than usual". */
export const SLOW_RECORDING_MS = 3 * 60 * 1000;

export const formatVnd = (amount: number) => fmt.vnd(amount);
/** "15 Dec" ("15 thg 12" in Vietnamese). */
export const formatShortDay = (iso: string) =>
  dateFormat({ day: 'numeric', month: 'short', timeZone: VIETNAM }).format(new Date(iso));
/** "14:10". */
export const formatClock = (date: Date) =>
  dateFormat({ hour: '2-digit', minute: '2-digit', timeZone: VIETNAM }).format(date);

/** "1 point = 1.000 ₫ off at Sáng Coffee · No cash value". */
export const pointValueLine = (shop: string, pointValueVnd: number) =>
  t('portal.words.pointValue', { value: formatVnd(pointValueVnd), shop });

/** "+400 points from recent purchases, arriving soon": earned, not on the balance yet. */
export const arrivingLine = (pointsOnTheWay: number) =>
  t('portal.words.arriving', { amount: `+${points(pointsOnTheWay)}` });

/** Whole days from now until `iso`, at least 0. */
export const daysLeft = (iso: string, now = Date.now()) =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - now) / DAY_MS));

/** "on 15 Dec", or once inside the last week, "in 3 days" / "tomorrow" / "today". */
export function whenItEnds(iso: string, now = Date.now()): string {
  const days = daysLeft(iso, now);
  if (days > LAST_WEEK_DAYS) return t('portal.words.onDay', { day: formatShortDay(iso) });
  if (days <= 0) return t('portal.words.today');
  if (days === 1) return t('portal.words.tomorrow');
  return t('portal.words.inDays', { count: days });
}

export const isSoon = (iso: string | null, now = Date.now()) =>
  !!iso && new Date(iso).getTime() > now && daysLeft(iso, now) <= SOON_DAYS;

/** "Use by 31 Dec", or "No end date". */
export const lastUseDay = (voucher: Pick<MemberPortalVoucher, 'expiresAt'>) =>
  voucher.expiresAt
    ? t('portal.words.useBy', { day: formatShortDay(voucher.expiresAt) })
    : t('portal.words.noEndDate');

/** Points coming in are "+", going out "−". */
export const isIncoming = (kind: MemberPortalActivity['kind']) =>
  kind === 'POINTS_EARNED' || kind === 'POINTS_RETURNED' || kind === 'POINTS_RETURNED_BY_OCTAP';

/** One history line, read like a statement: what happened, its details, and the points it moved. */
export interface ActivityText {
  /** "Purchase", "Used at Sáng Coffee". */
  what: string;
  /** "400.000 ₫ · Order A-1031". */
  detail: string | null;
  /** "+400 points" / "−200 points"; null when the line moved none. */
  amount: string | null;
}

export function activityLine(line: MemberPortalActivity, shop: string): ActivityText {
  const amount =
    line.points === null ? null : `${isIncoming(line.kind) ? '+' : '−'}${points(line.points)}`;
  const order = line.orderReference
    ? t('portal.words.order', { reference: line.orderReference })
    : null;
  const of = (what: string, ...detail: (string | null)[]): ActivityText => ({
    what,
    detail: detail.filter(Boolean).join(' · ') || null,
    amount,
  });
  switch (line.kind) {
    case 'POINTS_EARNED':
      return line.purchaseVnd !== null
        ? of(t('portal.words.purchase'), formatVnd(line.purchaseVnd), order)
        : of(t('portal.words.pointsEarned'), order);
    case 'POINTS_SPENT':
      return of(t('portal.words.usedAt', { shop }));
    case 'POINTS_RETURNED':
      return of(t('portal.words.returnedBy', { shop }));
    case 'POINTS_TAKEN_BACK':
      return of(
        t('portal.words.takenBackBy', { shop }),
        order && t('portal.words.refunded', { order }),
      );
    case 'POINTS_EXPIRED':
      return {
        what: t('portal.words.expired'),
        detail: null,
        amount: line.points === null ? null : points(line.points),
      };
    case 'POINTS_ADJUSTED':
      return of(t('portal.words.adjustedBy', { shop }));
    // Spent from this account without going through OctaP; OctaP gives them back.
    case 'POINTS_SPENT_UNPREPARED':
      return of(t('portal.words.spentOutsideOctap'), t('portal.words.octapIsGivingTheseBack'));
    case 'POINTS_RETURNED_BY_OCTAP':
      return of(t('portal.words.returnedByOctap'), t('portal.words.forASpendOctapDidntPrepare'));
    default:
      return of(t('portal.words.changeAt', { shop }));
  }
}

/** The state a line shows only when it isn't the normal, recorded one. */
export type LineState = 'verifying' | 'slow' | 'pending' | 'failed' | null;

export function lineState(line: MemberPortalActivity, now = Date.now()): LineState {
  if (line.ledger?.status === 'FAILED') return 'failed';
  // The shop's points budget can't cover it yet: the points arrive once the shop tops up.
  if (line.awaitingBudget) return 'pending';
  if (line.ledger?.status === 'PENDING')
    return now - new Date(line.at).getTime() > SLOW_RECORDING_MS ? 'slow' : 'verifying';
  return null;
}

/** The state's words, read while rendering. */
export const lineStateLabel = (state: Exclude<LineState, null>) =>
  t(`portal.words.lineState.${state}`);

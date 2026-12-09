import type { MemberPortalActivity, MemberPortalVoucher } from '@octap/internal-sdk';
import { points } from '@/app/receipts/receipt-words';

/**
 * The portal in plain words. Money reads like the console ("400.000 ₫"), points like "1,240
 * points", and dates in Vietnam's time ("15 Dec").
 */

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const shortDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const DAY_MS = 24 * 60 * 60 * 1000;

/** The second reminder: from here on, a reminder counts the days left. */
export const LAST_WEEK_DAYS = 7;
/** "Soon" (decided 2026-12-09): ending within 30 days. Core sends points in this window only. */
export const SOON_DAYS = 30;
/** A line still verifying past this reads "Taking longer than usual". */
export const SLOW_RECORDING_MS = 3 * 60 * 1000;

export const formatVnd = (amount: number) => vnd.format(amount);
/** "15 Dec". */
export const formatShortDay = (iso: string) => shortDay.format(new Date(iso));
/** "14:10". */
export const formatClock = (date: Date) => clock.format(date);

/** "1 point = 1.000 ₫ off at Sáng Coffee · No cash value". */
export const pointValueLine = (shop: string, pointValueVnd: number) =>
  `1 point = ${formatVnd(pointValueVnd)} off at ${shop} · No cash value`;

/** "+400 points from recent purchases, arriving soon": earned, not on the balance yet. */
export const arrivingLine = (pointsOnTheWay: number) =>
  `+${points(pointsOnTheWay)} from recent purchases, arriving soon`;

/** Whole days from now until `iso`, at least 0. */
export const daysLeft = (iso: string, now = Date.now()) =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - now) / DAY_MS));

/** "on 15 Dec", or once inside the last week, "in 3 days" / "tomorrow" / "today". */
export function whenItEnds(iso: string, now = Date.now()): string {
  const days = daysLeft(iso, now);
  if (days > LAST_WEEK_DAYS) return `on ${formatShortDay(iso)}`;
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export const isSoon = (iso: string | null, now = Date.now()) =>
  !!iso && new Date(iso).getTime() > now && daysLeft(iso, now) <= SOON_DAYS;

/** "Use by 31 Dec", or "No end date". */
export const lastUseDay = (voucher: Pick<MemberPortalVoucher, 'expiresAt'>) =>
  voucher.expiresAt ? `Use by ${formatShortDay(voucher.expiresAt)}` : 'No end date';

/** Points coming in are "+", going out "−". */
export const isIncoming = (kind: MemberPortalActivity['kind']) =>
  kind === 'POINTS_EARNED' || kind === 'POINTS_RETURNED';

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
  const order = line.orderReference ? `Order ${line.orderReference}` : null;
  const of = (what: string, ...detail: (string | null)[]): ActivityText => ({
    what,
    detail: detail.filter(Boolean).join(' · ') || null,
    amount,
  });
  switch (line.kind) {
    case 'POINTS_EARNED':
      return line.purchaseVnd !== null
        ? of('Purchase', formatVnd(line.purchaseVnd), order)
        : of('Points earned', order);
    case 'POINTS_SPENT':
      return of(`Used at ${shop}`);
    case 'POINTS_RETURNED':
      return of(`Returned by ${shop}`);
    case 'POINTS_TAKEN_BACK':
      return of(`Taken back by ${shop}`, order && `${order} refunded`);
    case 'POINTS_EXPIRED':
      return {
        what: 'Expired',
        detail: null,
        amount: line.points === null ? null : points(line.points),
      };
    case 'POINTS_ADJUSTED':
      return of(`Adjusted by ${shop}`);
    default:
      return of(`A change at ${shop}`);
  }
}

/** The state a line shows only when it isn't the normal, recorded one. */
export type LineState = 'verifying' | 'slow' | 'failed' | null;

export function lineState(line: MemberPortalActivity, now = Date.now()): LineState {
  if (line.ledger?.status === 'FAILED') return 'failed';
  if (line.ledger?.status === 'PENDING')
    return now - new Date(line.at).getTime() > SLOW_RECORDING_MS ? 'slow' : 'verifying';
  return null;
}

export const LINE_STATE_LABEL: Record<Exclude<LineState, null>, string> = {
  verifying: 'Verifying…',
  slow: 'Taking longer than usual',
  failed: "Didn't go through",
};

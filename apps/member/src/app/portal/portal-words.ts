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
/** A line still recording past this reads "Taking longer than usual". */
export const SLOW_RECORDING_MS = 3 * 60 * 1000;

export const formatVnd = (amount: number) => vnd.format(amount);
/** "15 Dec". */
export const formatShortDay = (iso: string) => shortDay.format(new Date(iso));
/** "14:10". */
export const formatClock = (date: Date) => clock.format(date);

/** "1 point = 1.000 ₫ off at Sáng Coffee · No cash value". */
export const pointValueLine = (shop: string, pointValueVnd: number) =>
  `1 point = ${formatVnd(pointValueVnd)} off at ${shop} · No cash value`;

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

/** One history line as a plain sentence: what changed first, then why. */
export function activityLine(line: MemberPortalActivity, shop: string): string {
  const amount = line.points === null ? null : points(line.points);
  const signed = amount ? `${isIncoming(line.kind) ? '+' : '−'}${amount}` : null;
  const order = line.orderReference ? `Order ${line.orderReference}` : null;
  switch (line.kind) {
    case 'POINTS_EARNED': {
      const purchase =
        line.purchaseVnd !== null ? `Purchase of ${formatVnd(line.purchaseVnd)}` : null;
      return [signed ?? 'Points earned', purchase, order].filter(Boolean).join(' · ');
    }
    case 'POINTS_SPENT':
      return [signed ?? 'Points spent', `Used at ${shop}`].join(' · ');
    case 'POINTS_RETURNED':
      return `${amount ? `+${amount}` : 'Points'} returned by ${shop}`;
    case 'POINTS_TAKEN_BACK':
      return [
        signed ?? 'Points taken back',
        `Taken back by ${shop}${line.orderReference ? ` (order ${line.orderReference} refunded)` : ''}`,
      ].join(' · ');
    case 'POINTS_EXPIRED':
      return amount ? `${amount} expired` : 'Points expired';
    case 'POINTS_ADJUSTED':
      return [amount ?? 'Points', `Adjusted by ${shop}`].join(' · ');
    default:
      return amount ? `${amount} at ${shop}` : `A change at ${shop}`;
  }
}

/** The state a line shows only when it isn't the normal, recorded one. */
export type LineState = 'recording' | 'slow' | 'failed' | null;

export function lineState(line: MemberPortalActivity, now = Date.now()): LineState {
  if (line.ledger?.status === 'FAILED') return 'failed';
  if (line.ledger?.status === 'PENDING')
    return now - new Date(line.at).getTime() > SLOW_RECORDING_MS ? 'slow' : 'recording';
  return null;
}

export const LINE_STATE_LABEL: Record<Exclude<LineState, null>, string> = {
  recording: 'Recording…',
  slow: 'Taking longer than usual',
  failed: "Didn't go through",
};

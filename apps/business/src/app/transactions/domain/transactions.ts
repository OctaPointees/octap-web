import type { LoyaltyTxStatus, LoyaltyTxType } from '@octap/internal-sdk';

/** Readable names for Core's transaction types. */
export const TX_LABEL: Record<LoyaltyTxType, string> = {
  EARN: 'Earned',
  REDEEM: 'Redeemed',
  ADJUSTMENT: 'Adjusted',
  EXPIRY: 'Expired',
  REVERSAL: 'Reversed',
  TRANSFER: 'Transferred',
};

export const TX_TYPES = Object.keys(TX_LABEL) as LoyaltyTxType[];

export const TX_STATUS_LABEL: Record<LoyaltyTxStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  FAILED: 'Failed',
  REVERSED: 'Reversed',
};

export const TX_STATUSES = Object.keys(TX_STATUS_LABEL) as LoyaltyTxStatus[];

const DAY_MS = 86_400_000;

/** Ranges the Range filter offers, as days back from now. */
export const RANGE_PRESETS = [
  { value: 'all', label: 'All time', days: null },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 3 months', days: 90 },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]['value'];

/** A preset, or one day picked on the activity heatmap (midnight UTC, as Core counts days). */
export type TransactionRange = { preset: RangePreset } | { day: number };

export const ALL_TIME: TransactionRange = { preset: 'all' };

/**
 * Core's `from` (included) and `to` (excluded) for a range. A preset counts back from now when the
 * page is fetched; a day runs midnight to midnight UTC.
 */
export function rangeBounds(range: TransactionRange, now = Date.now()) {
  if ('day' in range)
    return {
      from: new Date(range.day).toISOString(),
      to: new Date(range.day + DAY_MS).toISOString(),
    };
  const days = RANGE_PRESETS.find((preset) => preset.value === range.preset)!.days;
  return days === null ? {} : { from: new Date(now - days * DAY_MS).toISOString() };
}

export const rangeDayLabel = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * Why an earn got extra points, such as "2.5x · Gold + campaign", or `null` for none.
 * `multiplierBps` is the whole boost (10000 is 1x). The level is the customer's level at the time.
 */
export function extraPointsLabel(tx: {
  multiplierBps?: number;
  campaignId?: string | null;
  level?: { name: string } | null;
}): string | null {
  const bps = tx.multiplierBps ?? 10_000;
  if (bps <= 10_000) return null;
  const why = [tx.level?.name, tx.campaignId ? 'campaign' : null].filter(Boolean).join(' + ');
  return why ? `${bps / 10_000}x · ${why}` : `${bps / 10_000}x`;
}

import type { LoyaltyTxStatus, LoyaltyTxType } from '@octap/internal-sdk';
import { dateFormat, t } from '@octap/shared/i18n';

/** Readable names for Core's transaction types. */
export const TX_LABEL: Record<LoyaltyTxType, string> = {
  get EARN() {
    return t('transactions.transactions.earned');
  },
  get REDEEM() {
    return t('transactions.transactions.redeemed');
  },
  get ADJUSTMENT() {
    return t('transactions.transactions.adjusted');
  },
  get EXPIRY() {
    return t('transactions.transactions.expired');
  },
  get REVERSAL() {
    return t('transactions.transactions.reversed');
  },
  get TRANSFER() {
    return t('transactions.transactions.transferred');
  },
};

export const TX_TYPES = Object.keys(TX_LABEL) as LoyaltyTxType[];

export const TX_STATUS_LABEL: Record<LoyaltyTxStatus, string> = {
  get PENDING() {
    return t('transactions.transactions.pending');
  },
  get AWAITING_BUDGET() {
    return t('transactions.transactions.awaitingBudget');
  },
  get CONFIRMED() {
    return t('transactions.transactions.confirmed');
  },
  get FAILED() {
    return t('transactions.transactions.failed');
  },
  get REVERSED() {
    return t('transactions.transactions.reversed');
  },
};

export const TX_STATUSES = Object.keys(TX_STATUS_LABEL) as LoyaltyTxStatus[];

const DAY_MS = 86_400_000;

/** Ranges the Range filter offers, as days back from now. */
export const RANGE_PRESETS = [
  {
    value: 'all',
    get label() {
      return t('transactions.transactions.allTime');
    },

    days: null,
  },
  {
    value: '7d',
    get label() {
      return t('transactions.transactions.last7Days');
    },

    days: 7,
  },
  {
    value: '30d',
    get label() {
      return t('transactions.transactions.last30Days');
    },

    days: 30,
  },
  {
    value: '90d',
    get label() {
      return t('transactions.transactions.last3Months');
    },

    days: 90,
  },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]['value'];

/**
 * A preset, one day picked on the activity heatmap, or a span of days both included, as Insights
 * links to its period. Days are midnight UTC, as Core counts them.
 */
export type TransactionRange =
  { preset: RangePreset } | { day: number } | { from: number; to: number };

export const ALL_TIME: TransactionRange = { preset: 'all' };

/**
 * The filters as Core's transaction lists take them, without paging. The sandbox keeps no
 * campaign and refuses the field, so it never gets one.
 */
export function transactionQuery(filters: TransactionFilters, now = Date.now()) {
  return {
    ...(filters.type && { type: filters.type }),
    ...(filters.status && { status: filters.status }),
    ...(filters.memberId && { memberId: filters.memberId }),
    ...(filters.campaignId && !filters.sandbox && { campaignId: filters.campaignId }),
    ...(filters.credentialId && { credentialId: filters.credentialId }),
    ...(filters.receiptReference && { receiptReference: filters.receiptReference }),
    ...rangeBounds(filters.range, now),
  };
}

/**
 * Core's `from` (included) and `to` (excluded) for a range. A preset counts back from now when the
 * page is fetched; a day, or a span of days, runs from midnight UTC to the midnight after its last.
 */
export function rangeBounds(range: TransactionRange, now = Date.now()) {
  if ('day' in range)
    return {
      from: new Date(range.day).toISOString(),
      to: new Date(range.day + DAY_MS).toISOString(),
    };
  if ('from' in range)
    return {
      from: new Date(range.from).toISOString(),
      to: new Date(range.to + DAY_MS).toISOString(),
    };
  const days = RANGE_PRESETS.find((preset) => preset.value === range.preset)!.days;
  return days === null ? {} : { from: new Date(now - days * DAY_MS).toISOString() };
}

export const rangeDayLabel = () =>
  dateFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** What Core filters the list by. An empty value means any. */
export interface TransactionFilters {
  type: LoyaltyTxType | '';
  status: LoyaltyTxStatus | '';
  range: TransactionRange;
  /** One member's transactions, by the member's ID. */
  memberId: string;
  /** The earns one campaign boosted, by the campaign's ID (W-7). The live history only. */
  campaignId: string;
  /**
   * What one API key wrote (Core 0.6.8): its earns, the redemptions it opened, the points its
   * voucher claims took and its reversals. Read from the audit log, so it reaches past 30 days.
   */
  credentialId: string;
  /** One order number: the transactions whose receipt reference is exactly this (its earn). */
  receiptReference: string;
  /**
   * The sandbox history instead of the live one: what sandbox keys and the console's test buttons
   * did. Not a filter: Clear keeps it.
   */
  sandbox: boolean;
}

export const NO_TRANSACTION_FILTERS: TransactionFilters = {
  type: '',
  status: '',
  range: ALL_TIME,
  memberId: '',
  campaignId: '',
  credentialId: '',
  receiptReference: '',
  sandbox: false,
};

/** The `?` parameters the page keeps its filters in. */
export const TRANSACTION_PARAMS = [
  'member',
  'type',
  'status',
  'range',
  'day',
  'from',
  'to',
  'env',
  'campaign',
  'key',
  'order',
] as const;
export type TransactionParam = (typeof TRANSACTION_PARAMS)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The longest order number Core filters by. */
export const MAX_ORDER_NUMBER = 200;

/** An order number from a link: trimmed, empty when blank or longer than Core takes. */
export const readOrderNumber = (value: string | undefined) => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length <= MAX_ORDER_NUMBER ? trimmed : '';
};

/** A `yyyy-mm-dd` day as midnight UTC, or NaN. */
const readDay = (value: string | undefined) =>
  value && DAY.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

const spanDay = () =>
  dateFormat({
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** How a span reads in the Range select and to the assistant: "1 Nov 2026 – 30 Nov 2026". */
export const rangeSpanLabel = (range: { from: number; to: number }) =>
  `${spanDay().format(range.from)} – ${spanDay().format(range.to)}`;

/**
 * The filters a link asks for. Values are Core's, in any case (`?status=failed`); one the page
 * doesn't know is ignored rather than sent to Core. A `day` (`yyyy-mm-dd`, UTC) wins over a span
 * (`from` and `to`, both included), which wins over `range`.
 */
export function readTransactionFilters(
  values: Partial<Record<TransactionParam, string>>,
): TransactionFilters {
  const type = values.type?.toUpperCase() as LoyaltyTxType | undefined;
  const status = values.status?.toUpperCase() as LoyaltyTxStatus | undefined;
  const day = readDay(values.day);
  const [from, to] = [readDay(values.from), readDay(values.to)];
  const preset = RANGE_PRESETS.find(({ value }) => value === values.range)?.value;
  return {
    type: type && TX_TYPES.includes(type) ? type : '',
    status: status && TX_STATUSES.includes(status) ? status : '',
    range: !Number.isNaN(day)
      ? { day }
      : from <= to
        ? { from, to }
        : preset
          ? { preset }
          : ALL_TIME,
    memberId: values.member && UUID.test(values.member) ? values.member : '',
    campaignId: values.campaign && UUID.test(values.campaign) ? values.campaign : '',
    credentialId: values.key && UUID.test(values.key) ? values.key : '',
    receiptReference: readOrderNumber(values.order),
    sandbox: values.env?.toLowerCase() === 'sandbox',
  };
}

/** The filters as the page's `?` parameters, lower case; `all` and empty values are left out. */
export function transactionParams(filters: TransactionFilters): Record<TransactionParam, string> {
  const { range } = filters;
  return {
    member: filters.memberId,
    campaign: filters.campaignId,
    key: filters.credentialId,
    order: filters.receiptReference,
    type: filters.type.toLowerCase(),
    status: filters.status.toLowerCase(),
    range: 'preset' in range && range.preset !== 'all' ? range.preset : '',
    day: 'day' in range ? isoDay(range.day) : '',
    from: 'from' in range ? isoDay(range.from) : '',
    to: 'from' in range ? isoDay(range.to) : '',
    env: filters.sandbox ? 'sandbox' : '',
  };
}

/** Whether any filter narrows the list. */
export const hasTransactionFilters = (filters: TransactionFilters) =>
  Object.values(transactionParams({ ...filters, sandbox: false })).some(Boolean);

/**
 * What clicking a row opens: its trace, the story of what happened. The Verified badge opens the
 * proof instead. A sandbox row never reaches the ledger, so it has no trace: it opens its member.
 */
export const rowOpens = (tx: { isSandbox?: boolean | null }): 'trace' | 'member' =>
  tx.isSandbox ? 'member' : 'trace';

import { t } from '@octap/shared/i18n';
/**
 * A voucher's copies: the vouchers members hold of one voucher (Core `GET …/vouchers/:id/copies`)
 * and the counts on the catalog (`copyCounts`). Plain functions with no React and no `@/` imports,
 * so `node --test` can check them.
 */

export type CopyStatus = 'RESERVED' | 'AVAILABLE' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';
export type IssuedVia = 'PAID_CLAIM' | 'FREE_CLAIM' | 'GRANT' | 'REISSUE';

export interface CopyCounts {
  reserved: number;
  available: number;
  redeemed: number;
  expired: number;
  cancelled: number;
  paid: number;
  expiringSoon: number;
}

/** The order the status filter lists them in. */
export const COPY_STATUSES: CopyStatus[] = [
  'AVAILABLE',
  'REDEEMED',
  'RESERVED',
  'EXPIRED',
  'CANCELLED',
];

const COUNT_OF: Record<CopyStatus, keyof CopyCounts> = {
  RESERVED: 'reserved',
  AVAILABLE: 'available',
  REDEEMED: 'redeemed',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
};

export const countOf = (counts: CopyCounts | undefined, status: CopyStatus) =>
  counts ? counts[COUNT_OF[status]] : undefined;

/** Every copy ever issued, whatever happened to it since. */
export const totalCopies = (counts: CopyCounts) =>
  counts.reserved + counts.available + counts.redeemed + counts.expired + counts.cancelled;

/**
 * What a copy's status means to the business. A RESERVED copy bought with points waits for the
 * member's signature; any other waits for the chain to issue it.
 */
export function copyStatusLabel(status: CopyStatus, issuedVia: IssuedVia | null): string {
  switch (status) {
    case 'RESERVED':
      return issuedVia === 'PAID_CLAIM'
        ? t('rewards.copies.pendingSignature')
        : t('rewards.copies.issuing');
    case 'AVAILABLE':
      return t('rewards.copies.ready');
    case 'REDEEMED':
      return t('rewards.copies.used');
    case 'EXPIRED':
      return t('rewards.copies.expired');
    case 'CANCELLED':
      return t('rewards.copies.cancelled');
  }
}

/** The badge colour of each status. */
export const STATUS_TONE: Record<CopyStatus, string> = {
  RESERVED: 'badge-warning',
  AVAILABLE: 'badge-success',
  REDEEMED: 'badge-info',
  EXPIRED: 'badge-ghost',
  CANCELLED: 'badge-error',
};

/** The filter chip's label for a status: RESERVED covers both kinds of waiting. */
export const COPY_FILTER_LABELS: Record<CopyStatus, string> = {
  get AVAILABLE() {
    return t('rewards.copies.ready');
  },
  get REDEEMED() {
    return t('rewards.copies.used');
  },
  get RESERVED() {
    return t('rewards.copies.pending');
  },
  get EXPIRED() {
    return t('rewards.copies.expired');
  },
  get CANCELLED() {
    return t('rewards.copies.cancelled');
  },
};

/** How the member got it. Older copies of a free voucher don't say whether it was a gift. */
export function issuedViaLabel(issuedVia: IssuedVia | null): string {
  switch (issuedVia) {
    case 'PAID_CLAIM':
      return t('rewards.copies.exchanged');
    case 'FREE_CLAIM':
      return t('rewards.copies.free');
    case 'GRANT':
      return t('rewards.copies.gift');
    case 'REISSUE':
      return t('rewards.copies.reissued');
    default:
      return t('rewards.copies.freeOrGift');
  }
}

/**
 * The row's chain markers. `claimed` is the issue (the member's signed claim, or OctaP's grant),
 * `used` the member's use. A copy still waiting shows a pending marker; one cancelled before the
 * chain had it shows none.
 */
export function chainMarks(copy: {
  status: CopyStatus;
  claimDigest: string | null;
  useDigest: string | null;
}): { claimed: string | 'pending' | null; used: string | null } {
  const claimed = copy.claimDigest ?? (copy.status === 'RESERVED' ? 'pending' : null);
  return { claimed, used: copy.useDigest };
}

export interface VoucherPerformance {
  /** Copies issued, whatever happened to them since. */
  issued: number;
  used: number;
  /** Used out of those that reached a member and could be used: not waiting, not cancelled. */
  useRate: number | null;
  /** Points members paid for copies still standing. */
  pointsTakenIn: number;
  expiredUnused: number;
  expiringSoon: number;
  /** Ready and unused. */
  held: number;
}

export function performanceOf(counts: CopyCounts, pointsCost: number): VoucherPerformance {
  const reached = counts.available + counts.redeemed + counts.expired;
  return {
    issued: totalCopies(counts),
    used: counts.redeemed,
    useRate: reached > 0 ? counts.redeemed / reached : null,
    pointsTakenIn: counts.paid * pointsCost,
    expiredUnused: counts.expired,
    expiringSoon: counts.expiringSoon,
    held: counts.available,
  };
}

/** Rows whose status differs from the last read: the ones to point at after a live update. */
export function changedCopies(
  before: { id: string; status: CopyStatus }[] | undefined,
  after: { id: string; status: CopyStatus }[],
): string[] {
  if (!before) return [];
  const was = new Map(before.map((copy) => [copy.id, copy.status]));
  return after
    .filter((copy) => (was.has(copy.id) ? was.get(copy.id) !== copy.status : before.length > 0))
    .map((copy) => copy.id);
}

/** The detail page's tabs, in order; the first is the default. */
export const VOUCHER_TABS = ['overview', 'copies', 'performance', 'history'] as const;
export type VoucherTab = (typeof VOUCHER_TABS)[number];
export const voucherTabOf = (value: string | null): VoucherTab =>
  (VOUCHER_TABS as readonly string[]).includes(value ?? '') ? (value as VoucherTab) : 'overview';

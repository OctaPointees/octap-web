/**
 * "Give to a member": the Owner gives one member a copy of a voucher from the console (Core
 * `POST …/vouchers/:id/give`). The rules are the API grant's, so this only explains them before
 * and after Core decides. Plain functions with no React and no `@/` imports, so `node --test` can
 * check them.
 */
import { OctapError } from '@octap/internal-sdk';

/** Core's limit on the reason, counted after trimming (`VOUCHER_GIVE_MAX_REASON_LENGTH`). */
export const GIVE_REASON_MAX = 500;

/** Core issues a copy only while claims stay open this long, so the member has time to use it. */
const MIN_OPEN_MS = 24 * 60 * 60 * 1000;

interface GivenVoucher {
  status: string;
  publishStatus?: string | null;
  totalSupply?: number | null;
  claimedCount: number;
  perMemberLimit?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
}

/**
 * Why this voucher can't be given now, in the order Core checks, or `null` when it can. Core has
 * the last word: stock can run out between this check and the give.
 */
export function giveBlockedReason(voucher: GivenVoucher, now = Date.now()): string | null {
  switch (voucher.status) {
    case 'ACTIVE':
      break;
    case 'PAUSED':
      return 'Paused. Resume it to give it.';
    case 'DEPLETED':
      return 'Out of stock.';
    case 'EXPIRED':
      return 'Claims closed.';
    case 'ARCHIVED':
      return 'Archived.';
    default:
      return 'Not live yet.';
  }
  if (voucher.publishStatus !== 'PUBLISHED') return 'Not verified yet. Try again in a moment.';
  if (voucher.startsAt && Date.parse(voucher.startsAt) > now) return 'Not started yet.';
  if (voucher.expiresAt && Date.parse(voucher.expiresAt) - now < MIN_OPEN_MS)
    return 'Claims close within 24 hours.';
  if (voucher.totalSupply != null && voucher.claimedCount >= voucher.totalSupply)
    return 'Out of stock.';
  return null;
}

/** The reason field's error, or `undefined` when Core will take it. */
export function giveReasonError(reason: string): string | undefined {
  const text = reason.trim();
  if (!text) return 'Add a reason.';
  if (text.length > GIVE_REASON_MAX) return `At most ${GIVE_REASON_MAX} characters.`;
  return undefined;
}

/** "88 of 100 left · Up to 1 per member": what the Owner should know before giving. */
export function giveStockLine(voucher: GivenVoucher, fmt: (n: number) => string = String): string {
  const stock =
    voucher.totalSupply == null
      ? 'No stock limit'
      : `${fmt(Math.max(voucher.totalSupply - voucher.claimedCount, 0))} of ${fmt(voucher.totalSupply)} left`;
  const limit = voucher.perMemberLimit
    ? `Up to ${fmt(voucher.perMemberLimit)} per member`
    : 'No per-member limit';
  return `${stock} · ${limit}`;
}

interface FoundMember {
  id: string;
  displayName: string | null;
  email: string | null;
  externalMemberId: string | null;
  status: string;
}

/** A member the Owner can pick, or see and not pick (blocked). */
export interface GivePick {
  id: string;
  name: string;
  detail?: string;
  disabled: boolean;
  note?: string;
}

/**
 * The members a search found, by name (or email) and by exact external id, as one list: the
 * external id match first, each member once. A blocked member is listed, so the Owner sees why
 * they are missing, but can't be picked: Core refuses them.
 */
export function givePicks(byName: FoundMember[], byExternalId: FoundMember[]): GivePick[] {
  const seen = new Set<string>();
  return [...byExternalId, ...byName]
    .filter((member) => !seen.has(member.id) && seen.add(member.id))
    .map((member) => {
      const blocked = member.status !== 'ACTIVE';
      const detail = [member.externalMemberId, member.displayName && member.email]
        .filter(Boolean)
        .join(' · ');
      return {
        id: member.id,
        name: member.displayName ?? member.email ?? member.externalMemberId ?? 'Unnamed member',
        detail: detail || undefined,
        disabled: blocked,
        note: blocked ? 'Blocked' : undefined,
      };
    });
}

/** Core gave no answer, so the give may or may not have happened. */
const unknownOutcome = (error: unknown) =>
  !(error instanceof OctapError) || error.status === null || error.status >= 500;

/**
 * Whether to send the same idempotency key again. After no answer, the same key makes Core resume
 * the give it may already have made instead of giving a second copy. After a real answer, the next
 * attempt is a new give.
 */
export const keepGiveKey = (error: unknown) => error instanceof OctapError && unknownOutcome(error);

/** Core's refusal, in words for the Owner. */
export function giveErrorMessage(
  error: unknown,
  { memberName, perMemberLimit }: { memberName: string; perMemberLimit?: number | null },
): string {
  if (unknownOutcome(error)) return 'No response. Try again.';
  const { status, message } = error as OctapError;
  if (status === 409)
    return perMemberLimit
      ? `${memberName} already has ${perMemberLimit}, the limit per member.`
      : `${memberName} already has the limit per member.`;
  if (status === 403) return `${memberName} is blocked.`;
  if (status === 404) return 'Not found. Reload the page.';
  if (/depleted/i.test(message)) return 'Out of stock.';
  if (/not active/i.test(message)) return 'Not live. It may have been paused.';
  if (/not started/i.test(message)) return 'Not started yet.';
  if (/too soon/i.test(message)) return 'Claims close within 24 hours.';
  if (/not published/i.test(message)) return 'Not verified yet. Try again in a moment.';
  if (/Sui address/i.test(message))
    return `${memberName} hasn't signed in yet, so they can't receive vouchers.`;
  return message;
}

/** Where a given copy is: still being issued, verified, or cancelled before that. */
export type GiveProgress = 'issuing' | 'recorded' | 'failed';

export function giveProgress(
  copy: { status: string; claimDigest: string | null } | undefined,
): GiveProgress {
  if (!copy) return 'issuing';
  if (copy.claimDigest) return 'recorded';
  if (copy.status === 'CANCELLED') return 'failed';
  return 'issuing';
}

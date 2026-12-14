/**
 * "Give to a member": the Owner gives one member a copy of a voucher from the console (Core
 * `POST …/vouchers/:id/give`). The rules are the API grant's, so this only explains them before
 * and after Core decides. Plain functions with no React and no `@/` imports, so `node --test` can
 * check them.
 */
import { OctapError } from '@octap/internal-sdk';
import { t } from '@octap/shared/i18n';

/** Core's limit on the reason, counted after trimming (`VOUCHER_GIVE_MAX_REASON_LENGTH`). */
export const GIVE_REASON_MAX = 500;

/** Core issues a copy only while claims stay open this long, so the member has time to use it. */
const MIN_OPEN_MS = 24 * 60 * 60 * 1000;

interface GivenVoucher {
  status: string;
  validForDays?: number | null;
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
      return t('rewards.give.pausedResumeItToGiveIt');
    case 'DEPLETED':
      return t('rewards.give.outOfStock');
    case 'EXPIRED':
      return t('rewards.give.claimsClosed');
    case 'ARCHIVED':
      return t('rewards.give.archived');
    default:
      return t('rewards.give.notLiveYet');
  }
  if (voucher.publishStatus !== 'PUBLISHED') return t('rewards.give.notVerifiedYetTryAgainIn');
  if (voucher.startsAt && Date.parse(voucher.startsAt) > now)
    return t('rewards.give.notStartedYet');
  if (voucher.expiresAt && Date.parse(voucher.expiresAt) - now < MIN_OPEN_MS)
    return t('rewards.give.claimsCloseWithin24Hours');
  if (voucher.totalSupply != null && voucher.claimedCount >= voucher.totalSupply)
    return t('rewards.give.outOfStock');
  return null;
}

/** The reason field's error, or `undefined` when Core will take it. */
export function giveReasonError(reason: string): string | undefined {
  const text = reason.trim();
  if (!text) return t('rewards.give.addAReason');
  if (text.length > GIVE_REASON_MAX)
    return t('rewards.give.atMostGiveReasonMaxCharacters', {
      GIVE_REASON_MAX: GIVE_REASON_MAX,
    });
  return undefined;
}

/**
 * When a copy given now stops working, as Core sets it (`voucherUseDeadline`): `validForDays` from
 * now, but never past the voucher's own `expiresAt`. `null` when it never expires.
 */
export function givenCopyDeadline(
  voucher: Pick<GivenVoucher, 'expiresAt' | 'validForDays'>,
  now = Date.now(),
): Date | null {
  const closes = voucher.expiresAt ? Date.parse(voucher.expiresAt) : null;
  if (!voucher.validForDays) return closes === null ? null : new Date(closes);
  const own = now + voucher.validForDays * 24 * 60 * 60 * 1000;
  return new Date(closes === null ? own : Math.min(own, closes));
}

/**
 * The warning before giving: a given copy can't be taken back, not even by ending the voucher early,
 * so say until when the member keeps it.
 */
export function giveFinalLine(
  voucher: Pick<GivenVoucher, 'expiresAt' | 'validForDays'>,
  memberName: string | null,
  fmtDate: (iso: string) => string = (iso) => iso,
  now = Date.now(),
): string {
  const deadline = givenCopyDeadline(voucher, now);
  if (!deadline)
    return memberName
      ? t('rewards.give.finalNoExpiryNamed', { memberName })
      : t('rewards.give.finalNoExpiry');
  const until = fmtDate(deadline.toISOString());
  return memberName
    ? t('rewards.give.finalUntilNamed', { memberName, until })
    : t('rewards.give.finalUntil', { until });
}

/** "88 of 100 left · Up to 1 per member": what the Owner should know before giving. */
export function giveStockLine(voucher: GivenVoucher, fmt: (n: number) => string = String): string {
  const stock =
    voucher.totalSupply == null
      ? t('rewards.give.noStockLimit')
      : t('rewards.give.valueOfTotalsupplyLeft', {
          value: fmt(Math.max(voucher.totalSupply - voucher.claimedCount, 0)),
          totalSupply: fmt(voucher.totalSupply),
        });
  const limit = voucher.perMemberLimit
    ? t('rewards.give.upToPermemberlimitPerMember', {
        perMemberLimit: fmt(voucher.perMemberLimit),
      })
    : t('rewards.give.noPerMemberLimit');
  return `${stock} · ${limit}`;
}

interface FoundMember {
  id: string;
  displayName: string | null;
  email: string | null;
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
 * The members a search found (by name, email or phone), each once. A blocked member is listed, so
 * the Owner sees why they are missing, but can't be picked: Core refuses them.
 */
export function givePicks(found: FoundMember[]): GivePick[] {
  const seen = new Set<string>();
  return found
    .filter((member) => !seen.has(member.id) && seen.add(member.id))
    .map((member) => {
      const blocked = member.status !== 'ACTIVE';
      return {
        id: member.id,
        name: member.displayName ?? member.email ?? t('rewards.give.unnamedMember'),
        detail: (member.displayName && member.email) || undefined,
        disabled: blocked,
        note: blocked ? t('rewards.give.blocked') : undefined,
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
  if (unknownOutcome(error)) return t('rewards.give.noResponseTryAgain');
  const { status, message } = error as OctapError;
  if (status === 409)
    return perMemberLimit
      ? t('rewards.give.membernameAlreadyHasPermemberlimitTheLim', {
          memberName: memberName,
          perMemberLimit: perMemberLimit,
        })
      : t('rewards.give.membernameAlreadyHasTheLimitPer', {
          memberName: memberName,
        });
  if (status === 403)
    return t('rewards.give.membernameIsBlocked', {
      memberName: memberName,
    });
  if (status === 404) return t('rewards.give.notFoundReloadThePage');
  if (/depleted/i.test(message)) return t('rewards.give.outOfStock');
  if (/not active/i.test(message)) return t('rewards.give.notLiveItMayHaveBeen');
  if (/not started/i.test(message)) return t('rewards.give.notStartedYet');
  if (/too soon/i.test(message)) return t('rewards.give.claimsCloseWithin24Hours');
  if (/not published/i.test(message)) return t('rewards.give.notVerifiedYetTryAgainIn');
  if (/Sui address/i.test(message))
    return t('rewards.give.membernameHasntSignedInYetSo', {
      memberName: memberName,
    });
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

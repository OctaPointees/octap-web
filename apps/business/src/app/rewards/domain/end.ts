/**
 * "End now": the Owner ends a published voucher for good (Core `POST …/vouchers/:id/end`). It
 * becomes Expired; members keep the copies they hold until their own deadline, and the unused ones
 * bought with points can be refunded in the same step. Plain functions with no React and no `@/`
 * imports, so `node --test` can check them.
 */
import { t } from '@octap/shared/i18n';

/** The copies of a voucher, by what ending it does to them (Core `VoucherEndCopies`). */
export interface EndCopies {
  paidUnused: number;
  freeUnused: number;
  used: number;
  pending: number;
}

/** What Core answers after ending (Core `VoucherEndResult`), as much as the page needs. */
export interface EndOutcome {
  refunded: number;
  notRefunded: { serialCode: string; reason: string }[];
}

/**
 * The warning before a voucher goes live: what can and can't be taken back once members hold it.
 * A voucher bought with points can be refunded when ended early; a free one never can.
 */
export function activationFinalLine(reward: { pointsCost: number }): string {
  return reward.pointsCost > 0 ? t('rewards.end.activatePaid') : t('rewards.end.activateFree');
}

/** One line per kind of copy in the End now dialog; kinds with no copies are left out. */
export function endCopyLines(
  copies: EndCopies,
  refund: boolean,
  fmt: (n: number) => string = String,
): string[] {
  const lines: string[] = [];
  if (copies.paidUnused > 0)
    lines.push(
      refund
        ? t('rewards.end.paidRefunded', { count: copies.paidUnused, value: fmt(copies.paidUnused) })
        : t('rewards.end.paidKept', { count: copies.paidUnused, value: fmt(copies.paidUnused) }),
    );
  if (copies.freeUnused > 0)
    lines.push(
      t('rewards.end.freeKept', { count: copies.freeUnused, value: fmt(copies.freeUnused) }),
    );
  if (copies.used > 0)
    lines.push(t('rewards.end.used', { count: copies.used, value: fmt(copies.used) }));
  if (copies.pending > 0)
    lines.push(t('rewards.end.pending', { count: copies.pending, value: fmt(copies.pending) }));
  if (lines.length === 0) lines.push(t('rewards.end.nobodyHoldsIt'));
  return lines;
}

/**
 * The toast after ending: how many copies were refunded, and how many weren't. `retry` is a voucher
 * already ended, asked only to refund the rest.
 */
export function endDoneMessage(
  outcome: EndOutcome,
  fmt: (n: number) => string = String,
  retry = false,
): string {
  if (retry && outcome.refunded === 0 && outcome.notRefunded.length === 0)
    return t('rewards.end.nothingLeftToRefund');
  const lines = retry ? [] : [t('rewards.end.ended')];
  if (outcome.notRefunded.length > 0)
    lines.push(
      t('rewards.end.refundedSome', {
        count: outcome.notRefunded.length,
        value: fmt(outcome.refunded),
        failed: fmt(outcome.notRefunded.length),
      }),
    );
  else if (outcome.refunded > 0)
    lines.push(
      t('rewards.end.refundedAll', { count: outcome.refunded, value: fmt(outcome.refunded) }),
    );
  return lines.join(' ');
}

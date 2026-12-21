import { fmtDateTime } from '@/utils/format';
import { failureReason, waitingReason } from '@octap/shared/evidence/model';
import {
  OWNER_ONLY_LINKS,
  type StepState,
  type TraceLink,
  type TraceMoment,
  type TraceViewStep,
  type TraceWrite,
} from './trace';
import { t } from '@octap/shared/i18n';

/* How a step's state shows, shared by the Steps and Waterfall tabs. */

export const STATE_CLASS: Record<StepState, string> = {
  done: 'bg-success',
  pending: 'bg-warning',
  failed: 'bg-error',
  absent: 'bg-base-300',
};

/** A verification is a guarantee, not an outcome: verified is the calm blue, verifying is grey. */
export const VERIFY_STATE_CLASS: Record<StepState, string> = {
  ...STATE_CLASS,
  done: 'bg-info',
  pending: 'bg-base-content/30',
};

/** A write's verification as the console's shared badge; nothing when there is nothing to verify. */
export const VERIFY_BADGE: Record<StepState, 'confirmed' | 'pending' | 'failed' | null> = {
  done: 'confirmed',
  pending: 'pending',
  failed: 'failed',
  absent: null,
};

/**
 * The console's own pages a step links to; the explorer link lives in the step's details. A Business
 * Developer gets no button to an Owner-only page: the step's words still say it.
 */
export const pageLinks = (step: TraceViewStep, owner: boolean) =>
  step.links.filter(
    (link): link is Exclude<TraceLink, { type: 'suiTransaction' }> =>
      link.type !== 'suiTransaction' && (owner || !OWNER_ONLY_LINKS.has(link.type)),
  );

/**
 * What a write's verification says, in the vocabulary of the rest of the console. A pending one
 * says what it waits for and what happens next, and a failed one why, when Core says (#295), so the
 * trace alone explains it.
 */
export function verifyText(
  state: StepState,
  write: Pick<TraceWrite, 'step' | 'record' | 'failureCode'> | null,
  now = Date.now(),
): string | null {
  const record = write?.record ?? null;
  if (state === 'done')
    return record?.confirmedAt
      ? t('trace.steps.verifiedOnConfirmedat', {
          confirmedAt: fmtDateTime(record.confirmedAt),
        })
      : t('trace.steps.verified');
  if (state === 'pending')
    return (
      waitingReason(record?.waiting, now)?.detail ?? t('trace.steps.notVerifiedYetThisUpdatesBy')
    );
  if (state === 'failed') {
    const failure = write?.failureCode
      ? failureReason({
          status: 'FAILED',
          transactionType: write.step === 'earn' ? 'EARN' : 'REDEEM',
          failureCode: write.failureCode,
        })
      : null;
    return failure?.detail ?? t('trace.steps.itWasNotRecordedNothingChanged');
  }
  return null;
}

/** The short label of what a pending write waits for, for the step's title line; null if Core doesn't say. */
export function waitingLabel(write: Pick<TraceWrite, 'record'> | null): string | null {
  return write?.record?.status === 'PENDING'
    ? (waitingReason(write.record.waiting)?.label ?? null)
    : null;
}

const MOMENT_LABEL: Record<string, string> = {
  ACCEPTED: 'trace.steps.momentAccepted',
  ASKED: 'trace.steps.momentAsked',
  SIGNED: 'trace.steps.momentSigned',
  SENT: 'trace.steps.momentSent',
  CONFIRMED: 'trace.steps.momentConfirmed',
  RELEASED: 'trace.steps.momentReleased',
  CANCELLED: 'trace.steps.momentCancelled',
  FAILED: 'trace.steps.momentFailed',
};

/** A moment's words; a voucher use holds a voucher, every other hold holds points. Null for a kind this console doesn't know. */
export function momentLabel(kind: string, step: string, by?: string): string | null {
  if (kind === 'HELD')
    return t(step === 'use' ? 'trace.steps.momentHeldVoucher' : 'trace.steps.momentHeldPoints');
  // A cancelled earn (reversed while it waited for budget) held nothing, so nothing went back.
  if (kind === 'CANCELLED' && step === 'earn') return t('trace.steps.momentCancelledEarn');
  // Who cancelled it, when Core says (#299); an older Core, or a new value, keeps the plain label.
  if (kind === 'CANCELLED' && by === 'CUSTOMER') return t('trace.steps.momentCancelledCustomer');
  if (kind === 'CANCELLED' && by === 'BUSINESS') return t('trace.steps.momentCancelledBusiness');
  return MOMENT_LABEL[kind] ? t(MOMENT_LABEL[kind]) : null;
}

/**
 * Whether a write was kept before Core recorded every step (Core #298): it was verified with no
 * time for when it was approved or sent. Says so, rather than let a gap look like a skipped step.
 */
export function timelineIsPartial(timeline: TraceMoment[]): boolean {
  const kinds = new Set(timeline.map((moment) => moment.kind));
  return kinds.has('CONFIRMED') && !kinds.has('SIGNED') && !kinds.has('SENT');
}

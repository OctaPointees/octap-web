import { fmtDateTime } from '@/utils/format';
import type { StepState, TraceLedgerRecord, TraceLink, TraceViewStep } from './trace';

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

/** The console's own pages a step links to; the explorer link lives in the step's details. */
export const pageLinks = (step: TraceViewStep) =>
  step.links.filter(
    (link): link is Exclude<TraceLink, { type: 'suiTransaction' }> =>
      link.type !== 'suiTransaction',
  );

/** What a write's verification says, in the vocabulary of the rest of the console. */
export function verifyText(state: StepState, record: TraceLedgerRecord | null): string | null {
  if (state === 'done')
    return record?.confirmedAt ? `Verified on ${fmtDateTime(record.confirmedAt)}.` : 'Verified.';
  if (state === 'pending') return 'Not verified yet. This updates by itself.';
  if (state === 'failed') return 'It was not recorded. Nothing changed for the member.';
  return null;
}

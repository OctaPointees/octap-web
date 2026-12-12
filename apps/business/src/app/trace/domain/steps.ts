import { fmtDateTime } from '@/utils/format';
import {
  OWNER_ONLY_LINKS,
  type StepState,
  type TraceLedgerRecord,
  type TraceLink,
  type TraceViewStep,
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

/** What a write's verification says, in the vocabulary of the rest of the console. */
export function verifyText(state: StepState, record: TraceLedgerRecord | null): string | null {
  if (state === 'done')
    return record?.confirmedAt
      ? t('trace.steps.verifiedOnConfirmedat', {
          confirmedAt: fmtDateTime(record.confirmedAt),
        })
      : t('trace.steps.verified');
  if (state === 'pending') return t('trace.steps.notVerifiedYetThisUpdatesBy');
  if (state === 'failed') return t('trace.steps.itWasNotRecordedNothingChanged');
  return null;
}

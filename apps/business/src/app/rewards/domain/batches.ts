import type {
  VoucherBatchDto,
  VoucherBatchOutcome,
  VoucherFieldDifference,
  VoucherSeen,
} from '@octap/internal-sdk';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { columnOf } from './csv';
import type { Reward } from './draft';
import { stageOf } from './stage';
import { t } from '@octap/shared/i18n';

/**
 * What Core says about one row of an import (OCT-303), keyed by the row's place in the request.
 * The generated type loses `status`'s values, so this spells them out.
 */
export type BatchItemResult =
  | { index: number; code: string; status: 'created'; voucherId: string | null }
  | { index: number; code: string; status: 'unchanged'; voucherId: string; movedToBatch: boolean }
  | {
      index: number;
      code: string;
      status: 'conflict' | 'replaced';
      voucherId: string | null;
      differences: VoucherFieldDifference[];
    }
  | {
      index: number;
      code: string | null;
      status: 'error';
      error: { code: string; field: string | null; message: string };
    };

/**
 * How a row of an import reads in the Review step, in the merchant's words:
 * - `attention`: not written: wrong in the file, refused by Core, or different from a saved voucher.
 * - `revived`: an archived draft this import brings back (replaced, or unchanged but moved).
 * - `fresh`: a new draft.
 * - `saved`: already saved with the same values; nothing to do.
 */
export type ReviewGroup = 'attention' | 'revived' | 'fresh' | 'saved';

export function reviewGroupOf(result: BatchItemResult): ReviewGroup {
  switch (result.status) {
    case 'error':
    case 'conflict':
      return 'attention';
    case 'replaced':
      return 'revived';
    case 'unchanged':
      return result.movedToBatch ? 'revived' : 'saved';
    case 'created':
      return 'fresh';
  }
}

/** Core's field names, as the CSV columns a merchant edits. */
const CORE_TO_DRAFT: Record<string, string> = {
  pointsCost: 'pointsCost',
  get discountValue() {
    return t('rewards.batches.value');
  },

  totalSupply: 'totalSupply',
  perMemberLimit: 'perMemberLimit',
  validForDays: 'validForDays',
  startsAt: 'startsOn',
  expiresAt: 'closesOn',
};
export const columnOfCoreField = (field: string | null) =>
  field ? columnOf(CORE_TO_DRAFT[field] ?? field) : null;

/** Field labels for a difference between the saved voucher and the file. */
const FIELD_LABELS: Record<string, string> = {
  get title() {
    return t('rewards.batches.title');
  },
  get description() {
    return t('rewards.batches.description');
  },
  get pointsCost() {
    return t('rewards.batches.points');
  },
  get discountType() {
    return t('rewards.batches.type');
  },
  get discountValue() {
    return t('rewards.batches.value2');
  },
  get terms() {
    return t('rewards.batches.offerDetails');
  },
  get totalSupply() {
    return t('rewards.batches.numberAvailable');
  },
  get perMemberLimit() {
    return t('rewards.batches.perMemberLimit');
  },
  get startsAt() {
    return t('rewards.batches.claimsOpen');
  },
  get expiresAt() {
    return t('rewards.batches.claimsClose');
  },
  get validForDays() {
    return t('rewards.batches.validForDays');
  },
  get metadata() {
    return t('rewards.batches.metadata');
  },
};

function shown(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if ((field === 'startsAt' || field === 'expiresAt') && typeof value === 'string')
    return new Date(value).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  if (typeof value === 'number') return fmtNumber(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function describeDifference(difference: VoucherFieldDifference) {
  return {
    label: FIELD_LABELS[difference.field] ?? difference.field,
    saved: shown(difference.field, difference.stored),
    file: shown(difference.field, difference.sent),
  };
}

/**
 * Whether a saved voucher was changed after the import that brought it in, so a file built before
 * that change is older than what is saved. The import itself writes the voucher, a moment after the
 * batch row, hence the margin.
 */
export function editedAfterImport(
  voucher: Pick<Reward, 'updatedAt' | 'batchId'> | undefined,
  batches: Pick<VoucherBatchDto, 'id' | 'createdAt'>[] | undefined,
  marginMs = 5000,
): boolean {
  if (!voucher?.batchId) return false;
  const batch = batches?.find((b) => b.id === voucher.batchId);
  return Boolean(batch && Date.parse(voucher.updatedAt) > Date.parse(batch.createdAt) + marginMs);
}

/** A batch's name, or when it was made when it has none. */
export const batchTitle = (batch: Pick<VoucherBatchDto, 'name' | 'createdAt'>) =>
  batch.name ??
  t('rewards.batches.importOfCreatedat', {
    createdAt: fmtDateTime(batch.createdAt),
  });

/** Counts by what a merchant cares about: live, waiting for an Owner, still a draft, archived. */
export function batchProgress(batch: Pick<VoucherBatchDto, 'statusCounts'>) {
  const c = batch.statusCounts;
  const live = (c.ACTIVE ?? 0) + (c.PAUSED ?? 0) + (c.DEPLETED ?? 0) + (c.EXPIRED ?? 0);
  const waiting = c.PENDING_APPROVAL ?? 0;
  const draft = c.DRAFT ?? 0;
  const archived = c.ARCHIVED ?? 0;
  return { live, waiting, draft, archived, total: live + waiting + draft + archived };
}

export function describeProgress(progress: ReturnType<typeof batchProgress>): string {
  const parts = [
    progress.live && t('rewards.batches.nLive', { n: fmtNumber(progress.live) }),
    progress.waiting && t('rewards.batches.nWaiting', { n: fmtNumber(progress.waiting) }),
    progress.draft && t('rewards.batches.nDraft', { n: fmtNumber(progress.draft) }),
    progress.archived && t('rewards.batches.nArchived', { n: fmtNumber(progress.archived) }),
  ].filter(Boolean);
  return parts.join(' · ') || t('rewards.batches.empty');
}

/**
 * What the batch's buttons would touch, from its vouchers as they are now, as Core counts them.
 * Drafts and failed publishes (including one paused while it was publishing) are activated; an
 * Owner's activation also approves what waits. Pause takes live vouchers and drafts still
 * publishing; resume takes paused ones already on-chain.
 */
export function batchActions(vouchers: Reward[]) {
  let drafts = 0;
  let waiting = 0;
  let pausable = 0;
  let resumable = 0;
  let live = 0;
  for (const voucher of vouchers) {
    const stage = stageOf(voucher);
    if (stage === 'draft' || stage === 'rejected' || stage === 'failed') drafts += 1;
    if (stage === 'pending_approval') waiting += 1;
    // Core pauses live vouchers and drafts still publishing; one already paused is not counted again.
    if (
      voucher.status === 'ACTIVE' ||
      (voucher.status === 'DRAFT' && voucher.publishStatus === 'PUBLISHING')
    )
      pausable += 1;
    if (voucher.status === 'PAUSED' && voucher.publishStatus === 'PUBLISHED') resumable += 1;
    // A paused voucher whose publish failed never went live.
    if (
      ['ACTIVE', 'PAUSED', 'DEPLETED', 'EXPIRED'].includes(voucher.status) &&
      voucher.publishStatus !== 'FAILED'
    )
      live += 1;
  }
  return { drafts, waiting, pausable, resumable, live };
}

/**
 * The batch's vouchers as the Owner sees them now, sent with their Activate all (OCT-324). Core
 * approves or publishes only these, unchanged since: a voucher a Developer edited or submitted
 * again after the page loaded comes back `failed` instead of going live unseen.
 */
export const seenOf = (vouchers: Pick<Reward, 'id' | 'updatedAt'>[]): VoucherSeen[] =>
  vouchers.map((voucher) => ({ voucherId: voucher.id, updatedAt: voucher.updatedAt }));

/** What happened to one voucher after a batch action, as the row under it says. */
export function describeOutcome(outcome: VoucherBatchOutcome, reason: string | null): string {
  switch (outcome) {
    case 'publishing':
      return t('rewards.batches.publishing');
    case 'pendingApproval':
      return t('rewards.batches.sentForApproval');
    case 'paused':
      return t('rewards.batches.paused');
    case 'resumed':
      return t('rewards.batches.resumed');
    case 'archived':
      return t('rewards.batches.archived');
    case 'skipped':
      return t('rewards.batches.nothingToDo');
    case 'failed':
      return t('rewards.batches.notDoneValue', {
        value: reason ?? t('rewards.batches.coreRefusedIt'),
      });
  }
}

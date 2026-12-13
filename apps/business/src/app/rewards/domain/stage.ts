import type { Reward } from './draft';
import { totalCopies } from './copies';
import { t } from '@octap/shared/i18n';

/**
 * Where a reward is in its life, from Core's `status` and `publishStatus`. A live reward is also
 * `scheduled` before claims open and `claims_closed` after they close, so the merchant can tell
 * why nobody is claiming it.
 */
export type Stage =
  | 'draft'
  | 'rejected'
  | 'failed'
  | 'pending_approval'
  | 'publishing'
  | 'scheduled'
  | 'live'
  | 'paused'
  | 'claims_closed'
  | 'sold_out'
  | 'expired'
  | 'archived'
  | 'revoked';

/**
 * Each stage's name and colors: `tone` for a badge (cards, imports), `text` and `dot` for the
 * table's status, colored text after a dot. Written out in full so Tailwind finds every class.
 */
export const STAGES: Record<Stage, { label: string; tone: string; text: string; dot: string }> = {
  draft: {
    get label() {
      return t('rewards.stage.draft');
    },

    tone: 'badge-ghost',
    text: 'text-base-content/60',
    dot: 'bg-base-content/40',
  },
  rejected: {
    get label() {
      return t('rewards.stage.rejected');
    },

    tone: 'badge-error',
    text: 'text-error',
    dot: 'bg-error',
  },
  failed: {
    get label() {
      return t('rewards.stage.publishFailed');
    },

    tone: 'badge-error',
    text: 'text-error',
    dot: 'bg-error',
  },
  pending_approval: {
    get label() {
      return t('rewards.stage.awaitingApproval');
    },

    tone: 'badge-warning',
    text: 'text-warning',
    dot: 'bg-warning',
  },
  publishing: {
    get label() {
      return t('rewards.stage.publishing');
    },

    tone: 'badge-info',
    text: 'text-info',
    dot: 'bg-info',
  },
  scheduled: {
    get label() {
      return t('rewards.stage.scheduled');
    },

    tone: 'badge-info',
    text: 'text-info',
    dot: 'bg-info',
  },
  live: {
    get label() {
      return t('rewards.stage.live');
    },

    tone: 'badge-success',
    text: 'text-success',
    dot: 'bg-success',
  },
  paused: {
    get label() {
      return t('rewards.stage.paused');
    },

    tone: 'badge-warning',
    text: 'text-warning',
    dot: 'bg-warning',
  },
  claims_closed: {
    get label() {
      return t('rewards.stage.claimsClosed');
    },

    tone: 'badge-neutral',
    text: 'text-base-content/60',
    dot: 'bg-base-content/40',
  },
  sold_out: {
    get label() {
      return t('rewards.stage.soldOut');
    },

    tone: 'badge-neutral',
    text: 'text-base-content/60',
    dot: 'bg-base-content/40',
  },
  expired: {
    get label() {
      return t('rewards.stage.expired');
    },

    tone: 'badge-neutral',
    text: 'text-base-content/60',
    dot: 'bg-base-content/40',
  },
  archived: {
    get label() {
      return t('rewards.stage.archived');
    },

    tone: 'badge-neutral',
    text: 'text-base-content/60',
    dot: 'bg-base-content/40',
  },
  revoked: {
    get label() {
      return t('rewards.stage.revoked');
    },

    tone: 'badge-error',
    text: 'text-error',
    dot: 'bg-error',
  },
};

export function stageOf(reward: Reward, now = Date.now()): Stage {
  // Taken back by the Owner before anyone held it: closed for good.
  if (reward.status === 'REVOKED') return 'revoked';
  // A draft of an import that was archived (OCT-303): it never went live and can't any more.
  if (reward.status === 'ARCHIVED') return 'archived';
  if (reward.status === 'DEPLETED') return 'sold_out';
  if (reward.status === 'EXPIRED') return 'expired';
  if (reward.publishStatus === 'PUBLISHING') return 'publishing';
  if (reward.status === 'PENDING_APPROVAL') return 'pending_approval';
  if (reward.status === 'DRAFT') {
    if (reward.publishStatus === 'FAILED') return 'failed';
    // Back in draft because the Owner said no. Submitting again replaces the rejection.
    return reward.approval?.status === 'REJECTED' ? 'rejected' : 'draft';
  }
  // Paused while it was publishing, then the publish failed: it never went live, so it is a draft
  // whose publish failed, activated again like one.
  if (reward.status === 'PAUSED' && reward.publishStatus === 'FAILED') return 'failed';
  if (reward.status === 'PAUSED') return 'paused';
  if (reward.expiresAt && Date.parse(reward.expiresAt) <= now) return 'claims_closed';
  if (reward.startsAt && Date.parse(reward.startsAt) > now) return 'scheduled';
  return 'live';
}

/** Whether this person, not another member or an API key, submitted the reward for approval. */
export function submittedBy(reward: Reward, userId: string | undefined) {
  const by = reward.approval?.submittedBy;
  return !!userId && by?.type === 'USER' && by.id === userId;
}

/** The person's own rewards the Owner rejected, most recently rejected first. */
export function rejectedFor(rewards: Reward[], userId: string | undefined) {
  const reviewedAt = (reward: Reward) => Date.parse(reward.approval?.reviewedAt ?? '') || 0;
  return rewards
    .filter((reward) => stageOf(reward) === 'rejected' && submittedBy(reward, userId))
    .sort((a, b) => reviewedAt(b) - reviewedAt(a));
}

/** Once publishing starts, the offer is frozen on-chain; only availability can change. */
export const isLocked = (reward: Pick<Reward, 'publishStatus'>) =>
  reward.publishStatus === 'PUBLISHING' || reward.publishStatus === 'PUBLISHED';

/**
 * Whether nobody ever claimed or was given a copy. The catalog reads count copies by status; a write
 * answers without them, and then `claimedCount` is all there is. Core checks again on revoke.
 */
export const neverHeld = (reward: Pick<Reward, 'claimedCount' | 'copyCounts'>) =>
  reward.claimedCount === 0 && (!reward.copyCounts || totalCopies(reward.copyCounts) === 0);

/**
 * What the signed-in user may do with a reward, as Core decides it (OCT-236, OCT-59): Owners and
 * Developers write drafts; only the Owner pauses, resumes or changes a published reward. When the
 * organization requires approval, a Developer submits a draft instead of activating it, and the
 * Owner approves or rejects it.
 */
export function rewardPermissions(
  reward: Reward,
  { owner, approvalRequired }: { owner: boolean; approvalRequired: boolean },
) {
  const stage = stageOf(reward);
  const draft = stage === 'draft' || stage === 'rejected' || stage === 'failed';
  const published = isLocked(reward) && stage !== 'publishing';
  return {
    edit: draft,
    activate: draft && (owner || !approvalRequired),
    submit: draft && !owner && approvalRequired,
    approve: stage === 'pending_approval' && owner,
    reject: stage === 'pending_approval' && owner,
    withdraw: stage === 'pending_approval',
    pause: owner && ['scheduled', 'live'].includes(stage),
    resume: owner && stage === 'paused',
    availability: owner && published && stage !== 'revoked',
    duplicate: true,
    // Only a voucher already on-chain (a draft is simply left unused) that nobody ever held.
    revoke:
      owner && reward.publishStatus === 'PUBLISHED' && stage !== 'revoked' && neverHeld(reward),
  };
}
export type RewardPermissions = ReturnType<typeof rewardPermissions>;

/**
 * The PATCH that sets a published reward's availability. Core keeps a sold-out reward DEPLETED
 * after a supply-only change, so one that has room again is reactivated in the same request.
 */
export function availabilityPatch(
  reward: Pick<Reward, 'status' | 'claimedCount'>,
  totalSupply: number | null,
  perMemberLimit: number | null,
): { totalSupply: number | null; perMemberLimit: number | null; status?: 'ACTIVE' } {
  const reopens =
    reward.status === 'DEPLETED' && (totalSupply === null || totalSupply > reward.claimedCount);
  return { totalSupply, perMemberLimit, ...(reopens && { status: 'ACTIVE' as const }) };
}

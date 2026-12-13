import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationKeys } from '@/app/organization/utils';
import { useLiveStatus } from '@/app/live/liveStatus';
import { toRewardPatch, type Reward, type RewardInput } from '../domain/draft';
import { approvalChangeMessage, coreMessage, MISSING_APPROVAL } from '../domain/errors';
import {
  availabilityPatch,
  rejectedFor,
  rewardPermissions,
  stageOf,
  STAGES,
} from '../domain/stage';
import { t } from '@octap/shared/i18n';

/** How often the list is read again while a reward publishes on-chain. */
const PUBLISH_POLL_MS = 3000;
/** The same, while live updates are on: Core says when publishing ends, so this is only a backup. */
const PUBLISH_POLL_LIVE_MS = 30_000;

export const rewardKeys = {
  list: (organizationId: string) => ['console', 'organization', organizationId, 'rewards'] as const,
  /** The revoked ones, which the list above leaves out (Core's `?revoked=true`). */
  revoked: (organizationId: string) =>
    ['console', 'organization', organizationId, 'rewards', 'revoked'] as const,
  /** One voucher's copies (every page and filter), or every voucher's without `voucherId`. */
  copies: (organizationId: string, voucherId?: string) =>
    voucherId
      ? (['console', 'organization', organizationId, 'voucher-copies', voucherId] as const)
      : (['console', 'organization', organizationId, 'voucher-copies'] as const),
};

/**
 * Every reward route answers with the reward as it now is, so a write only replaces that reward in
 * the cached list: one request, nothing fetched again.
 */
const cacheOnly = { invalidates: [] };

function useRewardCache() {
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  // A write answers without `copyCounts` (catalog reads only), so the cached counts stay.
  return (saved: Reward) =>
    cache.setQueryData<Reward[]>(rewardKeys.list(organizationId), (list = []) =>
      list.some((reward) => reward.id === saved.id)
        ? list.map((reward) =>
            reward.id === saved.id
              ? { ...saved, copyCounts: saved.copyCounts ?? reward.copyCounts }
              : reward,
          )
        : [saved, ...list],
    );
}

/** Tells the page which reward just changed, so it can point at it. */
export type RewardReport = (saved: Reward, message: string) => void;

/**
 * Says how a publish ended. It can finish long after the click, and this is the moment Core
 * confirms it, so success is never announced earlier.
 */
function announcePublished(before: Reward[] | undefined, after: Reward[]) {
  for (const reward of after) {
    const previous = before?.find((candidate) => candidate.id === reward.id);
    if (previous?.publishStatus !== 'PUBLISHING' || reward.publishStatus === 'PUBLISHING') continue;
    const stage = stageOf(reward);
    if (stage === 'failed')
      notify.error(
        new Error(t('rewards.useRewards.openTheVoucherAndActivateIt')),
        t('rewards.useRewards.couldNotPublishTitle', {
          title: reward.title,
        }),
      );
    else notify.success('Live', `${reward.title}: ${STAGES[stage].label}`);
  }
}

/** The catalog, read again every few seconds while any reward is publishing. */
export function useRewards() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  const queryKey = rewardKeys.list(organizationId);
  const live = useLiveStatus() === 'live';
  return useQuery({
    queryKey,
    queryFn: async () => {
      const before = cache.getQueryData<Reward[]>(queryKey);
      const after = await unwrap(api.console.listRewards({ organizationId }));
      announcePublished(before, after);
      return after;
    },
    refetchInterval: (query) =>
      query.state.data?.some((reward) => reward.publishStatus === 'PUBLISHING')
        ? live
          ? PUBLISH_POLL_LIVE_MS
          : PUBLISH_POLL_MS
        : false,
  });
}

/** The vouchers the Owner revoked, newest first. Read only where they are shown. */
export function useRevokedRewards(enabled = true) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: rewardKeys.revoked(organizationId),
    queryFn: () => unwrap(api.console.listRewards({ organizationId, revoked: 'true' })),
    enabled,
  });
}

/**
 * How many rewards are waiting on the signed-in user, for the badge beside Vouchers in the
 * sidebar: for the Owner, those awaiting their approval; for anyone else, their own rewards the
 * Owner rejected. 0 until the list loads.
 */
export function useRewardsNeedingMe() {
  const { owner } = useOrganization();
  const { identity } = useAuth();
  const { data } = useRewards();
  if (!data) return 0;
  return owner
    ? data.filter((reward) => stageOf(reward) === 'pending_approval').length
    : rejectedFor(data, identity?.user.id).length;
}

/** What the signed-in user may do with a reward. */
export function useRewardPermissions() {
  const { owner, organization } = useOrganization();
  const approvalRequired = organization.voucherApprovalRequired;
  return (reward: Reward) => rewardPermissions(reward, { owner, approvalRequired });
}

/** Creates a draft, or saves an edited one. Errors stay with the form, which shows them by field. */
export function useSaveReward(editing: Reward | undefined, report: RewardReport) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useRewardCache();
  return useMutation({
    meta: cacheOnly,
    mutationFn: (input: RewardInput) =>
      unwrap(
        editing
          ? api.console.updateRewards({
              organizationId,
              id: editing.id,
              body: toRewardPatch(input),
            })
          : api.console.createRewards({ organizationId, body: input }),
      ),
    onSuccess: (saved) => {
      store(saved);
      report(
        saved,
        editing ? t('rewards.useRewards.draftSaved') : t('rewards.useRewards.draftCreated'),
      );
    },
  });
}

export type RewardAction =
  'activate' | 'pause' | 'resume' | 'submit' | 'withdraw' | 'approve' | 'reject' | 'revoke';

const DONE: Record<RewardAction, string> = {
  get activate() {
    return t('rewards.useRewards.activating');
  },
  get pause() {
    return t('rewards.useRewards.voucherPaused');
  },
  get resume() {
    return t('rewards.useRewards.voucherResumed');
  },
  get submit() {
    return t('rewards.useRewards.sentForApproval');
  },
  get withdraw() {
    return t('rewards.useRewards.takenBackToDraft');
  },
  get approve() {
    return t('rewards.useRewards.approved');
  },
  get reject() {
    return t('rewards.useRewards.sentBackToDraft');
  },
  get revoke() {
    return t('rewards.useRewards.voucherRevoked');
  },
};

/**
 * Moves a reward through its life: activate, pause and resume, the approval steps, and revoking. A
 * revoked reward leaves the list for the Revoked tab, so it is announced here: nothing is left on
 * the page to point at.
 */
export function useRewardAction(report: RewardReport) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useRewardCache();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    mutationFn: ({
      reward,
      action,
      reason = '',
    }: {
      reward: Reward;
      action: RewardAction;
      reason?: string;
    }) => {
      const id = reward.id;
      // Core decides only on what the user saw (OCT-324): the voucher as shown, and the submission
      // the Owner reviewed. One changed since is a 409, and the list is read again.
      const approvalRequestId = reward.approval?.id ?? '';
      // The dialog blocks this too; never send Core an empty id.
      if ((action === 'approve' || action === 'reject') && !approvalRequestId)
        throw new Error(MISSING_APPROVAL());
      if (action === 'activate')
        return unwrap(
          api.console.updateRewards({
            organizationId,
            id,
            body: { status: 'ACTIVE', expectedUpdatedAt: reward.updatedAt },
          }),
        );
      if (action === 'resume' || action === 'pause')
        return unwrap(
          api.console.updateRewards({
            organizationId,
            id,
            body: { status: action === 'pause' ? 'PAUSED' : 'ACTIVE' },
          }),
        );
      if (action === 'approve')
        return unwrap(api.console.approve({ organizationId, id, body: { approvalRequestId } }));
      if (action === 'reject')
        return unwrap(
          api.console.reject({ organizationId, id, body: { approvalRequestId, reason } }),
        );
      if (action === 'revoke')
        return unwrap(api.console.revokeRewards({ organizationId, id, body: { reason } }));
      return unwrap(api.console[action]({ organizationId, id }));
    },
    onSuccess: (saved, { action }) => {
      if (action === 'revoke') {
        cache.setQueryData<Reward[]>(rewardKeys.list(organizationId), (list) =>
          list?.filter((reward) => reward.id !== saved.id),
        );
        // Shown at once where the tab or its page already read the list; then read from Core.
        cache.setQueryData<Reward[]>(
          rewardKeys.revoked(organizationId),
          (list) => list && [saved, ...list.filter((reward) => reward.id !== saved.id)],
        );
        void cache.invalidateQueries({ queryKey: rewardKeys.revoked(organizationId) });
        notify.success(DONE.revoke, saved.title);
        return;
      }
      store(saved);
      report(
        saved,
        stageOf(saved) === 'publishing' ? t('rewards.useRewards.publishing') : DONE[action],
      );
    },
    onError: (error) => {
      if (error instanceof OctapError && [403, 404, 409].includes(error.status ?? 0)) {
        // The voucher may have changed or gone since it was shown: show it as it is now.
        void cache.invalidateQueries({ queryKey: rewardKeys.list(organizationId) });
        // The Owner may have turned approval on (403) or off (409) since this page loaded: read the
        // organization again, so the card offers Submit or Activate as it now should.
        if (error.status !== 404)
          void cache.invalidateQueries({
            queryKey: organizationKeys.detail(organizationId),
            exact: true,
          });
      }
      notify.error(
        new Error(approvalChangeMessage(error) ?? coreMessage(error)),
        t('rewards.useRewards.couldNotUpdateTheVoucher'),
      );
    },
  });
}

/** Changes a published reward's number available and per-member limit. */
export function useRewardAvailability(report: RewardReport) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useRewardCache();
  return useMutation({
    meta: cacheOnly,
    mutationFn: ({
      reward,
      totalSupply,
      perMemberLimit,
    }: {
      reward: Reward;
      totalSupply: number | null;
      perMemberLimit: number | null;
    }) =>
      unwrap(
        api.console.updateRewards({
          organizationId,
          id: reward.id,
          body: availabilityPatch(reward, totalSupply, perMemberLimit),
        }),
      ),
    onSuccess: (saved) => {
      store(saved);
      report(saved, t('rewards.useRewards.availabilitySaved'));
    },
    onError: (error) =>
      notify.error(new Error(coreMessage(error)), t('rewards.useRewards.couldNotSaveAvailability')),
  });
}

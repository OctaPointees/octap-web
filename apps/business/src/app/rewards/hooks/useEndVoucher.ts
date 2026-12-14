import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { fmtNumber } from '@/utils/format';
import { endDoneMessage } from '../domain/end';
import { coreMessage } from '../domain/errors';
import { cacheOnly, rewardKeys, useRewardCache, type RewardReport } from './useRewards';
import { t } from '@octap/shared/i18n';

/**
 * The copies ending this voucher would affect (Owner only). Read while `enabled`, never from an old
 * answer; the last one stays while the dialog closes. Kept apart from the copies' keys, so ending
 * the voucher doesn't ask for it again.
 */
export function useEndPreview(voucherId: string | undefined, enabled: boolean) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: [
      'console',
      'organization',
      organizationId,
      'voucher-end-preview',
      voucherId,
    ] as const,
    enabled: enabled && !!voucherId,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: async () =>
      (await unwrap(api.console.end({ organizationId, id: voucherId!, body: { dryRun: true } })))
        .copies,
  });
}

/**
 * Ends the voucher now (Owner only), refunding the unused copies bought with points when asked.
 * `retry` is one already ended, asked again to refund what is left: Core changes nothing else.
 * The answer replaces the voucher in the list; its copies and members' balances are read again.
 */
export function useEndVoucher(report: RewardReport) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const store = useRewardCache();
  const cache = useQueryClient();
  return useMutation({
    meta: cacheOnly,
    mutationFn: (input: { voucherId: string; refundUnused: boolean; retry: boolean }) =>
      unwrap(
        api.console.end({
          organizationId,
          id: input.voucherId,
          body: { refundUnused: input.refundUnused },
        }),
      ),
    onSuccess: (result, { retry }) => {
      store(result.voucher);
      void cache.invalidateQueries({ queryKey: rewardKeys.copies(organizationId) });
      void cache.invalidateQueries({ queryKey: memberKeys.all(organizationId) });
      report(result.voucher, endDoneMessage(result, fmtNumber, retry));
    },
    onError: (error) => {
      // The voucher may have changed or gone since it was shown: show it as it is now.
      if (error instanceof OctapError && [403, 404, 409].includes(error.status ?? 0))
        void cache.invalidateQueries({ queryKey: rewardKeys.list(organizationId) });
      notify.error(new Error(coreMessage(error)), t('rewards.end.couldNotEnd'));
    },
  });
}

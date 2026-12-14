/**
 * The organization's sandbox, driven from the console: test earns and redemptions for a member, and
 * a reset. Nothing here reaches a real balance, the public ledger or a webhook.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@octap/shared/components';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { transactionKeys } from '@/app/transactions/hooks/useTransactions';
import { fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';

export const sandboxKeys = {
  all: (organizationId: string) => ['console', 'organization', organizationId, 'sandbox'] as const,
  balance: (organizationId: string, memberId: string) =>
    [...sandboxKeys.all(organizationId), 'balance', memberId] as const,
};

/** A member's sandbox balance: separate from their real one. */
export function useSandboxBalance(memberId: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: sandboxKeys.balance(organizationId, memberId ?? ''),
    enabled: !!memberId,
    queryFn: () => unwrap(api.console.balance({ organizationId, memberId: memberId! })),
  });
}

/** Everything a sandbox change moves: balances and the sandbox history. */
function useRefreshSandbox() {
  const cache = useQueryClient();
  const { organizationId } = useOrganization();
  return () => {
    void cache.invalidateQueries({ queryKey: sandboxKeys.all(organizationId) });
    void cache.invalidateQueries({ queryKey: transactionKeys.all(organizationId) });
  };
}

/**
 * Earns sandbox points for a member on a purchase, under the organization's newest sandbox write
 * key, with the same rules as a live earn.
 */
export function useSandboxEarn(memberId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const refresh = useRefreshSandbox();
  return useMutation({
    mutationFn: (purchaseAmount: number) =>
      unwrap(api.console.earn({ organizationId, memberId, body: { purchaseAmount } })),
    onSuccess: (result) => {
      refresh();
      notify.success(
        result.pointsEarned === null
          ? t('sandbox.useSandbox.sandboxEarnRecorded')
          : t('sandbox.useSandbox.pointsearnedSandboxPointsEarned', {
              pointsEarned: fmtNumber(result.pointsEarned),
            }),
      );
    },
    onError: (cause) => notify.error(cause, t('sandbox.useSandbox.couldNotEarnInTheSandbox')),
  });
}

/**
 * Redeems a member's sandbox points for a discount, reserved and settled at once (there is no
 * customer device to sign in the sandbox), under the organization's newest sandbox write key.
 */
export function useSandboxRedeem(memberId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const refresh = useRefreshSandbox();
  return useMutation({
    mutationFn: ({
      pointsAmount,
      discountAmount,
    }: {
      pointsAmount: number;
      discountAmount: number;
    }) =>
      unwrap(
        api.console.redeem({
          organizationId,
          memberId,
          // The console works in VND, as the rest of it does.
          body: { pointsAmount, discountAmount, currency: 'VND' },
        }),
      ),
    onSuccess: (result) => {
      refresh();
      notify.success(
        t('sandbox.useSandbox.pointsRedeemedSandboxPointsRedeemed', {
          pointsRedeemed: fmtNumber(result.pointsRedeemed),
        }),
      );
    },
    onError: (cause) => notify.error(cause, t('sandbox.useSandbox.couldNotRedeemInTheSandbox')),
  });
}

/** Clears every sandbox balance and transaction of the organization. */
export function useResetSandbox() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const refresh = useRefreshSandbox();
  return useMutation({
    mutationFn: () => unwrap(api.console.reset({ organizationId })),
    onSuccess: (result) => {
      refresh();
      notify.success(
        t('sandbox.useSandbox.sandboxClearedTransactionsclearedTransac', {
          transactionsCleared: fmtNumber(result.transactionsCleared),
          balancesCleared: fmtNumber(result.balancesCleared),
        }),
      );
    },
    onError: (cause) => notify.error(cause, t('sandbox.useSandbox.couldNotResetTheSandbox')),
  });
}

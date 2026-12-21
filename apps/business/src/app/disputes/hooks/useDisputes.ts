import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  ConsoleDisputesCreditInput,
  ConsoleDisputesRejectInput,
  ConsoleDisputesReissueInput,
  ConsoleDisputesResolveInput,
  ConsoleDisputesReverseInput,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { DisputeList } from '../domain/disputes';

/** How often the open count in the sidebar is read again. */
const COUNT_REFRESH_MS = 60_000;

export const disputeKeys = {
  all: (organizationId: string) => ['console', 'organization', organizationId, 'disputes'] as const,
  list: (organizationId: string, status: DisputeList) =>
    [...disputeKeys.all(organizationId), status] as const,
};

/** The open or closed disputes, newest first (Core sends at most 200). Owners and Developers read them. */
export function useDisputes(status: DisputeList, { enabled = true }: { enabled?: boolean } = {}) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: disputeKeys.list(organizationId, status),
    queryFn: async () => (await unwrap(api.console.listDisputes({ organizationId, status }))).items,
    enabled,
    // An add-points dispute closes by itself once the points are confirmed.
    refetchInterval: status === 'OPEN' ? COUNT_REFRESH_MS : false,
  });
}

/** The number of open disputes, for the sidebar; nothing until the program is live. */
export function useOpenDisputeCount(enabled: boolean): number | undefined {
  const open = useDisputes('OPEN', { enabled });
  return open.data?.length || undefined;
}

type Action =
  | { kind: 'reject'; body: ConsoleDisputesRejectInput }
  | { kind: 'resolve'; body: ConsoleDisputesResolveInput }
  | { kind: 'reverse'; body: ConsoleDisputesReverseInput }
  | { kind: 'reissue'; body: ConsoleDisputesReissueInput }
  | { kind: 'credit'; body: ConsoleDisputesCreditInput };

/**
 * One answer to a dispute. Reverse, reissue and add points are the Owner's, and Core asks for a code
 * from their email first (the shared email code dialog answers and sends it again). Core answers
 * with the dispute as it now stands; everything on screen reloads, since a fix moves the member's
 * points or vouchers too.
 */
export function useDisputeAction(disputeId: string) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    mutationFn: (action: Action) => {
      const input = { organizationId, disputeId };
      switch (action.kind) {
        case 'reject':
          return unwrap(api.console.rejectDisputes({ ...input, body: action.body }));
        case 'resolve':
          return unwrap(api.console.resolve({ ...input, body: action.body }));
        case 'reverse':
          return unwrap(api.console.reverseDisputes({ ...input, body: action.body }));
        case 'reissue':
          return unwrap(api.console.reissue({ ...input, body: action.body }));
        case 'credit':
          return unwrap(api.console.credit({ ...input, body: action.body }));
      }
    },
    onSuccess: (_dispute, action) =>
      notify.success(
        action.kind === 'reject'
          ? t('disputes.done.rejected')
          : action.kind === 'resolve'
            ? t('disputes.done.handled')
            : action.kind === 'reverse'
              ? t('disputes.done.reversed')
              : action.kind === 'reissue'
                ? t('disputes.done.reissued')
                : t('disputes.done.pointsSent'),
      ),
  });
}

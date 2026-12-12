import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationKeys } from '@/app/organization/utils';
import { t } from '@octap/shared/i18n';

/** How often the pending transfer is read again while it waits for a System Admin. */
const POLL_MS = 15_000;

export const transferKeys = {
  pending: (organizationId: string) =>
    ['console', 'organization', organizationId, 'ownership-transfer'] as const,
};

/** A transfer waiting for a System Admin, with the Developer Core recorded when it was sent. */
export interface PendingTransfer {
  id: string;
  targetUserId: string;
  targetName: string | null;
  targetEmail: string | null;
  createdAt: string;
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

/**
 * The organization's pending ownership transfer, or null. Core keeps one Owner, and a System Admin
 * decides each transfer. While one waits it is read again by itself. Once it is decided, the
 * organization and the signed-in user's memberships are read again: an approved one has made this
 * user a Developer.
 */
export function usePendingTransfer() {
  const { api, refresh } = useAuth();
  const { organizationId, owner } = useOrganization();
  const cache = useQueryClient();
  return useQuery({
    queryKey: transferKeys.pending(organizationId),
    queryFn: async (): Promise<PendingTransfer | null> => {
      const page = await unwrap(
        api.console.listChangeRequests({
          organizationId,
          requestType: 'TRANSFER_OWNERSHIP',
          status: 'PENDING',
          limit: 1,
        }),
      );
      const request = page.items[0];
      const payload = (request?.payload ?? {}) as Record<string, unknown>;
      const pending = request
        ? {
            id: request.id,
            targetUserId: text(payload.targetUserId) ?? '',
            targetName: text(payload.targetName),
            targetEmail: text(payload.targetEmail),
            createdAt: request.createdAt,
          }
        : null;
      const before = cache.getQueryData<PendingTransfer | null>(
        transferKeys.pending(organizationId),
      );
      if (before && !pending) {
        void refresh().catch(() => undefined);
        void cache.invalidateQueries({ queryKey: organizationKeys.detail(organizationId) });
      }
      return pending;
    },
    enabled: owner,
    refetchInterval: (query) => (query.state.data ? POLL_MS : false),
  });
}

/** Asks a System Admin to make an active Developer the Owner. Nothing changes until they approve. */
export function useTransferOwnership() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [transferKeys.pending(organizationId)] },
    mutationFn: ({ targetUserId, reason }: { targetUserId: string; reason: string }) =>
      unwrap(
        api.console.propose({
          organizationId,
          body: { requestType: 'TRANSFER_OWNERSHIP', reason, payload: { targetUserId } },
        }),
      ),
    onSuccess: () => notify.success(t('team.useOwnershipTransfer.sentToASystemAdminFor')),
  });
}

/** Core's refusal, said for the dialog. Its 409s already name the rule that stopped the transfer. */
export function transferRefusal(error: unknown): string {
  if (!(error instanceof OctapError))
    return t('team.useOwnershipTransfer.octapCouldntBeReachedSoNothing');
  const message = error.message.trim();
  const sentence = message && !/[.!?]$/.test(message) ? `${message}.` : message;
  if (error.status === 409 && sentence) return sentence;
  if (error.status === 403) return t('team.useOwnershipTransfer.onlyTheOrganizationsOwnerCanHand');
  if (error.status === 400 && sentence) return sentence;
  return t('team.useOwnershipTransfer.octapCouldntBeReachedSoNothing2');
}

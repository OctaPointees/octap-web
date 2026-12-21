import { useMutation, useQuery } from '@tanstack/react-query';
import type { IdentityChangePayload } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { programRequestKeys } from './useProgramRequests';

const identityKey = (organizationId: string) =>
  [...programRequestKeys.list(organizationId), 'identity'] as const;

/** The organization's legal details requests, newest first: the last ten are enough to follow one. */
export function useIdentityRequests() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: identityKey(organizationId),
    queryFn: async () =>
      (
        await unwrap(
          api.console.listChangeRequests({
            organizationId,
            requestType: 'UPDATE_IDENTITY',
            limit: 10,
          }),
        )
      ).items,
  });
}

/** Sends a legal details change for a System Admin to review. */
export function useProposeIdentityChange() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: { invalidates: [identityKey(organizationId)] },
    mutationFn: (input: { reason: string; payload: IdentityChangePayload }) =>
      unwrap(
        api.console.propose({
          organizationId,
          body: { requestType: 'UPDATE_IDENTITY', reason: input.reason, payload: input.payload },
        }),
      ),
    onSuccess: () => notify.success(t('settings.identityChange.sent')),
  });
}

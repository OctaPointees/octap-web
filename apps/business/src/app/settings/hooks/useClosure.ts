import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

export const closureKeys = {
  detail: (organizationId: string) =>
    ['console', 'organization', organizationId, 'closure'] as const,
};

/**
 * Where closing the organization stands (#19): nothing, a request waiting for OctaP, or a date.
 * With what it would end today, the same figures OctaP weighs. Owners only.
 */
export function useClosure({ enabled }: { enabled: boolean }) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: closureKeys.detail(organizationId),
    queryFn: () => unwrap(api.console.closure({ organizationId })),
    enabled,
  });
}

/**
 * Each change reloads the identity too: the team banner reads `scheduledClosure` from `/me`.
 */
function useAfterClosureChange() {
  const { refresh } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return () => {
    void cache.invalidateQueries({ queryKey: closureKeys.detail(organizationId) });
    void refresh().catch(() => undefined);
  };
}

/**
 * The founder asks OctaP to close the organization: a DEACTIVATE change request carrying the slug
 * typed as `confirmation`. Core asks for a code from the founder's sign-in email first; the shared
 * email code dialog answers that and sends the request again.
 */
export function useRequestClosure() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const after = useAfterClosureChange();
  return useMutation({
    mutationFn: (input: { reason: string; confirmation: string }) =>
      unwrap(
        api.console.propose({
          organizationId,
          body: { requestType: 'DEACTIVATE', payload: {}, ...input },
        }),
      ),
    onSuccess: () => {
      notify.success(t('settings.closeOrganization.sent'));
      after();
    },
    onError: (cause) => notify.error(cause, t('settings.closeOrganization.couldNotSend')),
  });
}

/** The founder withdraws a request still waiting, or cancels a scheduled closing before its date. */
export function useCancelClosure() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const after = useAfterClosureChange();
  return useMutation({
    /** `scheduled`: what the founder sees now, so the message says what happened. */
    mutationFn: (input: { scheduled: boolean }) =>
      unwrap(api.console.cancelClosure({ organizationId })).then((view) => ({ view, ...input })),
    onSuccess: ({ scheduled }) => {
      notify.success(
        scheduled
          ? t('settings.closeOrganization.cancelled')
          : t('settings.closeOrganization.withdrawn'),
      );
      after();
    },
    onError: (cause) => notify.error(cause, t('settings.closeOrganization.couldNotCancel')),
  });
}

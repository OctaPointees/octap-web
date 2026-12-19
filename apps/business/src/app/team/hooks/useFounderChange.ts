import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { requestFounderChange } from '../data/founderChange';
import type { FounderChange } from '../domain/founderChange';
import { teamKeys } from './useTeam';

export const founderChangeKey = (organizationId: string) =>
  ['console', 'organization', organizationId, 'founder-change'] as const;

/** The organization's newest founder change, or null. Core shows it to Owners only. */
export function useFounderChange() {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useQuery({
    queryKey: founderChangeKey(organizationId),
    // Core answers "none" with an empty body, which arrives as '' rather than null.
    queryFn: async () => {
      const change: unknown = await unwrap(api.console.founderChange({ organizationId }));
      return change && typeof change === 'object' && 'id' in change
        ? (change as FounderChange)
        : null;
    },
    enabled: owner,
  });
}

/**
 * Asks for a founder change, objects to one, or cancels one. Each keeps Core's answer in the cache;
 * an applied change also changes the staff list (who is the founder), so that is read again.
 */
export function useFounderChangeActions() {
  const { api, apiBaseUrl, getAccessToken } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  const settle = async (change: FounderChange) => {
    cache.setQueryData(founderChangeKey(organizationId), change);
    if (change.state === 'APPLIED')
      await cache.invalidateQueries({ queryKey: teamKeys.staff(organizationId) });
  };
  const ask = useMutation({
    meta: { invalidates: [] },
    mutationFn: (input: { targetUserId: string; reason: string; documents: File[] }) =>
      requestFounderChange({ apiBaseUrl, token: getAccessToken(), organizationId, ...input }),
    onSuccess: settle,
    onError: (cause) => notify.error(cause, t('team.founderChange.couldNotSendTheRequest')),
  });
  const object = useMutation({
    meta: { invalidates: [] },
    mutationFn: async (reason: string) =>
      (await unwrap(
        api.console.objectToFounderChange({ organizationId, body: { reason } }),
      )) as FounderChange,
    onSuccess: settle,
    onError: (cause) => notify.error(cause, t('team.founderChange.couldNotObject')),
  });
  const cancel = useMutation({
    meta: { invalidates: [] },
    mutationFn: async () =>
      (await unwrap(api.console.cancelFounderChange({ organizationId }))) as FounderChange,
    onSuccess: settle,
    onError: (cause) => notify.error(cause, t('team.founderChange.couldNotCancel')),
  });
  return { ask, object, cancel };
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { originsToSave, type OriginChanges } from '../domain/signInOrigins';

const signInOriginsKey = (organizationId: string) =>
  ['console', 'organization', organizationId, 'sign-in-origins'] as const;

/** The sites customers can sign in from. The Owner and a Business Developer both read them. */
export function useSignInOrigins() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: signInOriginsKey(organizationId),
    queryFn: () => unwrap(api.console.signInOrigins({ organizationId })),
  });
}

/**
 * Saves changes to the list. Core's PUT replaces the whole list and has no version check, so this
 * reads it again first and applies the changes to that, rather than drop what a teammate just added.
 */
export function useSaveSignInOrigins() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async (changes: OriginChanges) => {
      const latest = await unwrap(api.console.signInOrigins({ organizationId }));
      const origins = originsToSave(latest.origins, changes);
      return unwrap(api.console.setSignInOrigins({ organizationId, body: { origins } }));
    },
    onSuccess: (saved) => cache.setQueryData(signInOriginsKey(organizationId), saved),
  });
}

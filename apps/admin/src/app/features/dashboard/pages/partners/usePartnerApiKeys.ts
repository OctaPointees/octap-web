import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { PlatformApiCredential } from '@octap/internal-sdk';
import { reasonBody, type ApiKeyBlockReason } from '@/utils/reasons';

export const apiKeyKeys = {
  list: (organizationId: string) => ['partners', 'api-keys', organizationId] as const,
};

/**
 * The organization's active API keys, with OctaP's block and its full reason. Each read is recorded
 * in its audit log, so the list isn't read again behind the admin's back.
 */
export function usePartnerApiKeys(organizationId: string) {
  const { api } = useAuth();
  return useQuery({
    queryKey: apiKeyKeys.list(organizationId),
    queryFn: () => unwrap(api.platform.listApiCredentials({ organizationId })),
    enabled: Boolean(organizationId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Puts the key Core answers with in the list, without reading the list again. */
function useKeepKey(organizationId: string) {
  const queryClient = useQueryClient();
  return (key: PlatformApiCredential) =>
    queryClient.setQueryData<PlatformApiCredential[]>(apiKeyKeys.list(organizationId), (keys) =>
      keys?.map((current) => (current.id === key.id ? key : current)),
    );
}

/** Blocks one key with a reason and a note; Core emails the organization's Owners. */
export function useBlockApiKey(organizationId: string) {
  const { api } = useAuth();
  const keep = useKeepKey(organizationId);
  return useMutation({
    mutationFn: (input: { credentialId: string; reasonCode: ApiKeyBlockReason; note: string }) =>
      unwrap(
        api.platform.block({
          organizationId,
          credentialId: input.credentialId,
          body: reasonBody(input.reasonCode, input.note),
        }),
      ),
    onSuccess: keep,
  });
}

/** Unblocks one key, with an optional internal note; Core emails the Owners. */
export function useUnblockApiKey(organizationId: string) {
  const { api } = useAuth();
  const keep = useKeepKey(organizationId);
  return useMutation({
    mutationFn: (input: { credentialId: string; note: string }) =>
      unwrap(
        api.platform.unblock({
          organizationId,
          credentialId: input.credentialId,
          body: input.note.trim() ? { note: input.note.trim() } : {},
        }),
      ),
    onSuccess: keep,
  });
}

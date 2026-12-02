import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { organizationKeys } from '@/app/organization/utils';
import { requestedSlugOf } from '@/app/organization/slug';

/** How often the pending request is looked at again, so an approval shows without a reload. */
const POLL_MS = 30_000;

const slugChangeKey = (organizationId: string) =>
  ['console', 'organization', organizationId, 'change-requests', 'UPDATE_SLUG'] as const;

/**
 * The slug an Owner asked for and OctaP hasn't decided yet (OCT-367), or `null`. When it stops
 * being pending, the organization is read again, so an approved slug shows at once.
 */
export function usePendingSlugChange(organizationId: string, enabled: boolean) {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useQuery({
    queryKey: slugChangeKey(organizationId),
    enabled,
    queryFn: async () => {
      const page = await unwrap(
        api.console.listChangeRequests({
          organizationId,
          requestType: 'UPDATE_SLUG',
          status: 'PENDING',
          limit: 1,
        }),
      );
      const pending = page.items.map(requestedSlugOf).find((slug) => slug !== null) ?? null;
      const before = cache.getQueryData<string | null>(slugChangeKey(organizationId));
      if (before && !pending)
        void cache.invalidateQueries({ queryKey: organizationKeys.detail(organizationId) });
      return pending;
    },
    refetchInterval: (query) => (query.state.data ? POLL_MS : false),
  });
}

/** Sends an Owner's `UPDATE_SLUG` change request for a System Admin to review. */
export function useRequestSlugChange(organizationId: string) {
  const { api } = useAuth();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (input: { slug: string; reason: string }) =>
      unwrap(
        api.console.propose({
          organizationId,
          body: { requestType: 'UPDATE_SLUG', reason: input.reason, payload: { slug: input.slug } },
        }),
      ),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: slugChangeKey(organizationId) });
      notify.success('Slug change sent to OctaP for review');
    },
    onError: (cause) => notify.error(cause, 'The slug change was not sent'),
  });
}

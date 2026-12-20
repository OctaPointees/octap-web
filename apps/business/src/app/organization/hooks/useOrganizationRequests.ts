import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@octap/shared/authentication';
import { unwrap } from '@octap/shared/authentication';

/** Prefix of the organization-requests query key: invalidate it after submitting a request. */
export const organizationRequestsKey = ['console', 'organization-requests'] as const;

/** How often a request waiting for a System Admin is read again, so a decision shows by itself. */
export const PENDING_POLL_MS = 5_000;

/**
 * The signed-in user's own organization requests, cached by TanStack Query and shared by the
 * organization list and the create page. Keyed per user; signing out clears the cache. While one
 * waits for a decision it is read again every {@link PENDING_POLL_MS}.
 */
export function useOrganizationRequests() {
  const { identity, api } = useAuth();
  const userId = identity?.user.id;
  return useQuery({
    queryKey: [...organizationRequestsKey, userId],
    queryFn: () => unwrap(api.console.applications()),
    enabled: !!userId,
    refetchInterval: (query) =>
      query.state.data?.some((request) => request.status === 'PENDING') ? PENDING_POLL_MS : false,
  });
}

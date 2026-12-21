import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

/** One of the signed-in user's own applications, as `GET /v1/console/organization-requests` gives it. */
export type OwnApplication = NonNullable<
  ReturnType<typeof useOrganizationRequests>['data']
>[number];

/**
 * Withdraws a waiting application (`POST …/organization-requests/:id/withdraw`): its slug and its
 * place under the limit are free again; its failed eKYC tries still count.
 */
export function useWithdrawApplication() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.console.withdrawApplication({ id })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: organizationRequestsKey });
      // The onboarding answer counts waiting applications under the limit.
      void queryClient.invalidateQueries({ queryKey: ['console', 'onboarding'] });
    },
  });
}

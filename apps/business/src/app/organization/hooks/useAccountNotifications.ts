import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { PENDING_POLL_MS, useOrganizationRequests } from './useOrganizationRequests';

/** Prefix of the account notifications' query key. */
export const accountNotificationsKey = ['console', 'account-notifications'] as const;

/** How often they are read again when nothing waits for a decision. */
const IDLE_POLL_MS = 60_000;

/**
 * The account's own notifications, outside any organization: its applications, identity checks,
 * documents and its organizations' state. Read again every {@link PENDING_POLL_MS} while one of its
 * applications waits for a decision, else every minute.
 */
export function useAccountNotifications() {
  const { identity, api } = useAuth();
  const userId = identity?.user.id;
  const requests = useOrganizationRequests();
  const waiting = requests.data?.some((request) => request.status === 'PENDING') ?? false;
  return useQuery({
    queryKey: [...accountNotificationsKey, userId],
    queryFn: () => unwrap(api.console.notifications()),
    enabled: !!userId,
    refetchInterval: waiting ? PENDING_POLL_MS : IDLE_POLL_MS,
  });
}

/** Marks every notification of the account read. */
export function useMarkAccountNotificationsRead() {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.console.markNotificationsRead()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountNotificationsKey }),
  });
}

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OneTimeCodeChannel } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';

/** How often the list asks Core for new messages, while the tab is visible. */
const REFRESH_MS = 3_000;
const PAGE_SIZE = 50;

export interface MessageFilter {
  channel: OneTimeCodeChannel | '';
  /** Needs a channel: Core reads it as a phone number or an email address. */
  destination: string;
}

const keys = {
  status: ['test-messages', 'status'] as const,
  list: (filter: MessageFilter) => ['test-messages', 'list', filter] as const,
};

/** Whether Core mock-delivers codes here. `off`: nothing to show, and nothing can be sent. */
export function useDeliveryStatus() {
  const { api } = useAuth();
  return useQuery({
    queryKey: keys.status,
    queryFn: () => unwrap(api.platform.testMessagesStatus()),
    staleTime: 60_000,
  });
}

/**
 * The kept messages, newest first, refreshed every few seconds so a code shows up while a tester
 * signs up in another tab. React Query pauses the refresh while this tab is hidden.
 */
export function useTestMessages(filter: MessageFilter, enabled: boolean) {
  const { api } = useAuth();
  const channel = filter.channel || undefined;
  const destination = channel && filter.destination.trim() ? filter.destination.trim() : undefined;
  return useInfiniteQuery({
    queryKey: keys.list(filter),
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.listTestMessages({
          channel,
          destination,
          limit: PAGE_SIZE,
          cursor: pageParam,
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: REFRESH_MS,
    retry: 1,
  });
}

/** Sends a `TEST` code. The list picks it up on its next refresh; this refreshes it at once. */
export function useSendTestCode() {
  const { api } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { channel: OneTimeCodeChannel; destination: string }) =>
      unwrap(api.platform.sendTestCode(input)),
    onSuccess: () => client.invalidateQueries({ queryKey: ['test-messages', 'list'] }),
  });
}

/** Checks a `TEST` code, as a sign-up form would: right once, then used. */
export function useVerifyTestCode() {
  const { api } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { channel: OneTimeCodeChannel; destination: string; code: string }) =>
      unwrap(api.platform.verifyTestCode(input)),
    onSettled: () => client.invalidateQueries({ queryKey: ['test-messages', 'list'] }),
  });
}

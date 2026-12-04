import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { dashboardKeys } from '@/app/dashboard/hooks/useDashboardData';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationKeys } from '@/app/organization/utils';
import {
  isOpen,
  isProgramRequest,
  type ProgramPayload,
  type ProgramRequestType,
} from '../domain/program';

/** How often the list reloads while a request is in review or being applied. */
const POLL_MS = 15_000;

export const programRequestKeys = {
  list: (organizationId: string) =>
    ['console', 'organization', organizationId, 'change-requests'] as const,
};

/**
 * The organization's program requests (set-up, earn rate, top-ups), newest first: the latest 100
 * change requests from Core, in one page, keeping the program ones. While any is still open it
 * reloads by itself, and when one closes it reloads the organization and the budget too, so terms
 * a request just applied show at once, here and in Insights.
 */
export function useProgramRequests() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useQuery({
    queryKey: programRequestKeys.list(organizationId),
    queryFn: async () => {
      const page = await unwrap(api.console.listChangeRequests({ organizationId, limit: 100 }));
      const requests = page.items.filter(isProgramRequest);
      // One that was open last time and isn't now has just been applied (or not): the terms and the
      // budget may have changed, and Insights reads the budget to tell whether the program is live.
      const before = cache.getQueryData<typeof requests>(programRequestKeys.list(organizationId));
      const closed = before
        ?.filter(isOpen)
        .some((open) => requests.some((now) => now.id === open.id && !isOpen(now)));
      if (closed) {
        void cache.invalidateQueries({ queryKey: organizationKeys.detail(organizationId) });
        void cache.invalidateQueries({ queryKey: dashboardKeys.budget(organizationId) });
      }
      return requests;
    },
    refetchInterval: (query) => (query.state.data?.some(isOpen) ? POLL_MS : false),
  });
}

/**
 * The Owner proposes a program change. A set-up and a higher cap wait for a System Admin; a top-up
 * within the cap applies at once, and so do an earn-rate change and a lower cap, which carry the
 * organization's slug as `confirmation` (OCT-407). Core answers which happened, so the message
 * follows its answer. The budget and the program terms are reloaded too, since a top-up or a cap
 * change moves them.
 */
export function useProposeProgramChange() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    meta: {
      // A lower cap applies at once and the cap shows from the organization's program terms.
      invalidates: [
        programRequestKeys.list(organizationId),
        dashboardKeys.budget(organizationId),
        organizationKeys.detail(organizationId),
      ],
    },
    mutationFn: (input: {
      requestType: ProgramRequestType;
      reason: string;
      payload: ProgramPayload;
      confirmation?: string;
    }) => unwrap(api.console.propose({ organizationId, body: input })),
    onSuccess: (request, input) =>
      notify.success(
        request.status === 'PENDING'
          ? 'Sent to a System Admin for review'
          : input.requestType === 'PROGRAM_CAP_CHANGE'
            ? 'Budget cap changed'
            : 'Applied without review. OctaP is updating the blockchain.',
      ),
    onError: (cause) => notify.error(cause, 'Could not send the request'),
  });
}

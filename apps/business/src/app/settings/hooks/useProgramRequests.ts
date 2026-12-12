import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { notify } from '@octap/shared/components';
import { dashboardKeys } from '@/app/dashboard/hooks/useDashboardData';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationKeys } from '@/app/organization/utils';
import {
  closedSince,
  isOpen,
  PACE_DAYS,
  refreshAfterClose,
  isProgramRequest,
  type ProgramPayload,
  type ProgramRequestType,
} from '../domain/program';
import { t } from '@octap/shared/i18n';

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
  const query = useQuery({
    queryKey: programRequestKeys.list(organizationId),
    queryFn: async () => {
      const page = await unwrap(api.console.listChangeRequests({ organizationId, limit: 100 }));
      return page.items.filter(isProgramRequest);
    },
    refetchInterval: (query) => (query.state.data?.some(isOpen) ? POLL_MS : false),
  });

  // One that was open last time and isn't now has just been applied (or not): the terms and the
  // budget may have changed, and Insights reads the budget to tell whether the program is live.
  // Done once the list is in, never while it loads, so the reload can't touch the list itself.
  const previous = useRef(query.data);
  useEffect(() => {
    const before = previous.current;
    previous.current = query.data;
    if (query.data && closedSince(before, query.data))
      refreshAfterClose(cache, [
        organizationKeys.detail(organizationId),
        dashboardKeys.budget(organizationId),
      ]);
  }, [query.data, cache, organizationId]);

  return query;
}

/**
 * The Owner proposes a program change. A set-up and a higher cap wait for a System Admin (a higher
 * cap within twice the current one applies at once with a code from the Owner's email); a top-up
 * within the cap applies at once, and so do an earn-rate change and a lower cap, which carry the
 * organization's slug as `confirmation` (OCT-407). Core answers which happened, so the message
 * follows its answer. The budget and the program terms are reloaded too, since a top-up or a cap
 * change moves them.
 */
export function useProposeProgramChange({
  inlineErrors = false,
}: {
  /** The caller shows Core's refusal itself (a dialog, next to the figures), so no toast. */
  inlineErrors?: boolean;
} = {}) {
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
      /** The code from the Owner's sign-in email: a higher cap within the bounds applies at once. */
      verificationCode?: string;
    }) => unwrap(api.console.propose({ organizationId, body: input })),
    onSuccess: (request, input) =>
      notify.success(
        request.status === 'PENDING'
          ? t('settings.useProgramRequests.sentToASystemAdminFor')
          : input.requestType === 'PROGRAM_CAP_CHANGE'
            ? t('settings.useProgramRequests.budgetCapChanged')
            : t('settings.useProgramRequests.appliedWithoutReviewUpdating'),
      ),
    onError: (cause) => {
      if (!inlineErrors)
        notify.error(cause, t('settings.useProgramRequests.couldNotSendTheRequest'));
    },
  });
}

/**
 * Points members earned a day over the last `PACE_DAYS`, from the program analytics: the pace the
 * cap suggestions and "days until the cap" use. Null when it can't be read (no program yet, or the
 * plan lacks analytics), so the screens fall back to plain figures.
 */
export function useEarnPace({ enabled }: { enabled: boolean }) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const query = useQuery({
    queryKey: ['console', 'organization', organizationId, 'earn-pace', PACE_DAYS] as const,
    queryFn: async () => {
      const from = new Date(Date.now() - PACE_DAYS * 86_400_000).toISOString();
      const summary = await unwrap(api.console.summaryAnalytics({ organizationId, from }));
      return summary.circulation.earned / PACE_DAYS;
    },
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
  });
  return query.data ?? null;
}

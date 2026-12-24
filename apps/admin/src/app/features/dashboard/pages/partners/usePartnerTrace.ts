import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { Trace, TraceChoice, TraceKeyKind } from '@octap/internal-sdk';
import type { DisputeList } from './trace';

/** What Core answers for one key: nothing, several things to choose from, or the trace. */
export type PartnerTraceResult =
  | { status: 'NOT_FOUND'; key: string }
  | { status: 'CHOOSE'; key: string; matchedAs: TraceKeyKind; choices: TraceChoice[] }
  | { status: 'FOUND'; key: string; matchedAs: TraceKeyKind; trace: Trace };

/*
 * Each read is recorded in the organization's audit log (`platform.trace.read`,
 * `platform.disputes.read`), so none is read again behind the admin's back: no refetch on focus,
 * kept until Reload.
 */
const recorded = { staleTime: Infinity, refetchOnWindowFocus: false } as const;

/** One key traced in one organization, read only. */
export function usePartnerTrace(organizationId: string, key: string | null) {
  const { api } = useAuth();
  return useQuery({
    queryKey: ['partners', 'trace', organizationId, key ?? ''] as const,
    queryFn: async () =>
      (await unwrap(api.platform.trace({ organizationId, key: key! }))) as PartnerTraceResult,
    enabled: Boolean(organizationId && key),
    ...recorded,
  });
}

/** The organization's open or closed disputes, newest first, read only. */
export function usePartnerDisputes(organizationId: string, status: DisputeList) {
  const { api } = useAuth();
  return useQuery({
    queryKey: ['partners', 'disputes', organizationId, status] as const,
    queryFn: async () =>
      (await unwrap(api.platform.listDisputes({ organizationId, status }))).items,
    enabled: Boolean(organizationId),
    ...recorded,
  });
}

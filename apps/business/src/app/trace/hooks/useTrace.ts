import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { stillVerifying, TRACE_REFRESH_MS, type TraceResult } from '../domain/trace';

export const traceKeys = {
  of: (organizationId: string, key: string) =>
    ['console', 'organization', organizationId, 'trace', key] as const,
};

/** Core's trace of one key, read again by itself while a write is still verifying. */
export function useTrace(key: string | null) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: traceKeys.of(organizationId, key ?? ''),
    queryFn: async (): Promise<TraceResult> =>
      (await unwrap(api.console.trace({ organizationId, key: key! }))) as TraceResult,
    enabled: !!key,
    refetchInterval: (query) => (stillVerifying(query.state.data) ? TRACE_REFRESH_MS : false),
  });
}

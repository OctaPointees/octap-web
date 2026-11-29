import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { Period } from '../domain/insights';

/**
 * Core's analytics summary for one period, in one request: points, members, vouchers and the daily
 * trend together, so changing the period moves every figure and the chart at once. The previous
 * period stays on screen while the next one loads.
 */
export function useProgramInsights(period: Period) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: ['console', 'organization', organizationId, 'analytics', 'summary', period] as const,
    queryFn: () =>
      unwrap(api.console.summaryAnalytics({ organizationId, from: period.from, to: period.to })),
    placeholderData: keepPreviousData,
  });
}

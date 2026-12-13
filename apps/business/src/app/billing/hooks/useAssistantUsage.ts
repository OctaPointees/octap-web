import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

/** The browser's IANA time zone, so the days split where the Owner's days do. */
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The assistant's token use over Core's default range (the last 30 days), by day, member and model.
 * Core answers 403 to anyone but the Owner, so only the Owner asks.
 */
export function useAssistantUsage() {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useQuery({
    queryKey: ['console', 'organization', organizationId, 'assistant-usage', timeZone()] as const,
    queryFn: () => unwrap(api.console.assistantUsage({ organizationId, timeZone: timeZone() })),
    enabled: owner,
    staleTime: 60_000,
  });
}

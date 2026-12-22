import { useQuery } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

/**
 * Where the organization stands on each Get started item, in one read (`GET …/setup`): whether it
 * is done, and whether the plan includes it. Read again each time the dashboard opens, so something
 * just set up shows ticked. A Core without this read answers 404: no retry, the caller falls back.
 */
export function useSetupSummary() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: ['console', 'organization', organizationId, 'setup'],
    queryFn: () => unwrap(api.console.setupSummary({ organizationId })),
    retry: (count, error) => !(error instanceof OctapError && error.status === 404) && count < 2,
  });
}

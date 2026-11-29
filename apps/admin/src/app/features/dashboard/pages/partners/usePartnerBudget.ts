import { useQuery } from '@tanstack/react-query';
import { OctapError } from '@octap/internal-sdk';
import { useAuth } from '@octap/shared/authentication';

/** The budget read, which Core answers with 404 while there is no active program. */
export function usePartnerBudget(organizationId: string, active: boolean) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['partners', 'budget', organizationId],
    queryFn: async () => {
      const response = await client.platform.readIssuanceBudget({ organizationId });
      if (response.error) {
        if (response.error instanceof OctapError && response.error.status === 404) return null;
        throw response.error;
      }
      return response.data;
    },
    enabled: active,
    staleTime: 60_000,
  });
}

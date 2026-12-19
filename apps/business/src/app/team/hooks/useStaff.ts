import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { teamKeys } from './useTeam';

/** The team's Owners and Business Developers, which Core shows an Owner before verification too. */
export function useStaff(organizationId: string | undefined, enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: teamKeys.staff(organizationId ?? ''),
    queryFn: () => unwrap(api.console.staff({ organizationId: organizationId! })),
    enabled: enabled && !!organizationId,
  });
}

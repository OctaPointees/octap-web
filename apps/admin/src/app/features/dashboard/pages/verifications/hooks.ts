import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

export const verificationKeys = { all: ['platform', 'verifications'] as const };

/** eKYC attempts waiting for a System Admin: unclear results and the last failed try. */
export function useVerificationQueue() {
  const { api } = useAuth();
  return useQuery({
    queryKey: verificationKeys.all,
    queryFn: () => unwrap(api.platform.listVerifications()),
    staleTime: 60_000,
  });
}

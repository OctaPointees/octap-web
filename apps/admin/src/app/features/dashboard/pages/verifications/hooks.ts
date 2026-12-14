import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

export const verificationKeys = { all: ['platform', 'verifications'] as const };

/**
 * Organizations waiting for a System Admin: eKYC attempts with an unclear result or the last failed
 * try, and business registration certificates to confirm.
 */
export function useVerificationQueue() {
  const { api } = useAuth();
  return useQuery({
    queryKey: verificationKeys.all,
    queryFn: () => unwrap(api.platform.listVerifications()),
    staleTime: 60_000,
  });
}

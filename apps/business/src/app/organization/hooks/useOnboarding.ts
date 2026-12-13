import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

/** Prefix of the onboarding query keys: invalidate it after a phone or eKYC change. */
export const onboardingKey = ['console', 'onboarding'] as const;

/** What the signed-in user still has to do before applying: a verified phone, room under the limit. */
export function useOnboarding() {
  const { identity, api } = useAuth();
  const userId = identity?.user.id;
  return useQuery({
    queryKey: [...onboardingKey, 'me', userId],
    queryFn: () => unwrap(api.console.onboarding()),
    enabled: !!userId,
  });
}

/** An organization's eKYC state, for the person who applied for it or its Owner. */
export function useVerification(organizationId: string | undefined) {
  const { identity, api } = useAuth();
  return useQuery({
    queryKey: [...onboardingKey, 'verification', identity?.user.id, organizationId],
    queryFn: () => unwrap(api.console.verificationState({ organizationId: organizationId! })),
    enabled: !!identity && !!organizationId,
  });
}

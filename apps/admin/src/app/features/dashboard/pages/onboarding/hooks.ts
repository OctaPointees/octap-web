import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

export const onboardingKeys = {
  metrics: (days: number) => ['platform', 'onboarding', 'metrics', days] as const,
};

/** The onboarding monitor for the last `days` days: the funnel, eKYC, certificates and reviews. */
export function useOnboardingMetrics(days: number) {
  const { api } = useAuth();
  return useQuery({
    queryKey: onboardingKeys.metrics(days),
    queryFn: () => unwrap(api.platform.metrics({ days })),
    staleTime: 60_000,
  });
}

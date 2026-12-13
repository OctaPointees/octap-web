import { useEffect } from 'react';
import { useAuth } from '@octap/shared/authentication';

/** A page of business onboarding, as the System Admin's onboarding monitor counts it. */
export type OnboardingPage = 'TYPE' | 'DETAILS' | 'REVIEW' | 'VERIFY';

/**
 * Tells Core the person reached a page of onboarding, so a System Admin can see where people stop.
 * Fire and forget: a lost report never gets in the person's way.
 */
export function useOnboardingStep(page: OnboardingPage | undefined, organizationId?: string) {
  const { api } = useAuth();
  useEffect(() => {
    if (!page || !api) return;
    api.console.onboardingStep({ step: page, organizationId }).catch(() => undefined);
  }, [api, page, organizationId]);
}

import { useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { CONSENT_VERSION, type ConsentPurpose } from '../data/verification';
import { onboardingKey } from './useOnboarding';

/** Records the person's choices with Core, to the wording shown here. */
export function useConsents(organizationId: string) {
  const { api } = useAuth();
  const queryClient = useQueryClient();
  return async (choices: Partial<Record<ConsentPurpose, boolean>>) => {
    const state = await unwrap(
      api.console.setConsents({ organizationId, body: { version: CONSENT_VERSION, ...choices } }),
    );
    await queryClient.invalidateQueries({ queryKey: onboardingKey });
    return state;
  };
}

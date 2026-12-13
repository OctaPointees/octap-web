import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { SignInProfileField } from '../domain/signInProfileFields';

const signInProfileFieldsKey = (organizationId: string) =>
  ['console', 'organization', organizationId, 'sign-in-profile-fields'] as const;

/** What the sign-in page asks a new customer for besides name and phone. Owner and Business Developer. */
export function useSignInProfileFields() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useQuery({
    queryKey: signInProfileFieldsKey(organizationId),
    queryFn: () => unwrap(api.console.signInProfileFields({ organizationId })),
  });
}

/** Replaces the whole list: what is switched on when the form is saved. */
export function useSaveSignInProfileFields() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const cache = useQueryClient();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: (fields: SignInProfileField[]) =>
      unwrap(api.console.setSignInProfileFields({ organizationId, body: { fields } })),
    onSuccess: (saved) => cache.setQueryData(signInProfileFieldsKey(organizationId), saved),
  });
}

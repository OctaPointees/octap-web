import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';

/**
 * The people with this exact email or phone number, each with the organizations they belong to.
 * Each answer is recorded in those organizations' audit logs, so it runs only on Search and is never
 * read again behind the admin's back.
 */
export function usePeople(q: string) {
  const { api } = useAuth();
  return useQuery({
    queryKey: ['people', q],
    queryFn: () => unwrap(api.platform.findPeople({ q })),
    enabled: q.length > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

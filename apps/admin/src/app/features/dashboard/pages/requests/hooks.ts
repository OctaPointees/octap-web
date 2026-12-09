import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@octap/shared/authentication';
import type { ChangeRequest } from './types';

export const changeRequestKeys = {
  all: ['requests', 'change-requests'] as const,
};

/**
 * Every change request across organizations, read page by page. The review queue and the
 * dashboard share it, so a decision made on one shows on the other.
 */
export function useChangeRequests() {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: changeRequestKeys.all,
    queryFn: async (): Promise<ChangeRequest[]> => {
      const requests: ChangeRequest[] = [];
      let cursor: string | undefined;
      do {
        const response = await client.platform.listChangeRequests({ limit: 100, cursor });
        if (response.error) throw response.error;
        requests.push(...response.data.items);
        cursor = response.data.nextCursor ?? undefined;
      } while (cursor);
      return requests;
    },
    staleTime: 5 * 60 * 1000,
  });
}

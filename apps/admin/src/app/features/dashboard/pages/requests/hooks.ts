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

/**
 * Organization applications as a System Admin reads them (`GET /v1/platform/organization-requests`),
 * each with its applicant's history (`applicantHistory`, `suspicious` when it looks like spam). With
 * `applicant` (an email): that account's applications only, waiting ones too whatever their check.
 */
export function usePlatformApplications(applicant?: string) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['requests', 'organization-requests', applicant ?? null],
    queryFn: async () => {
      const response = await client.platform.listOrganizationRequests(
        applicant ? { applicant } : {},
      );
      if (response.error) throw response.error;
      return response.data;
    },
    staleTime: 60 * 1000,
  });
}

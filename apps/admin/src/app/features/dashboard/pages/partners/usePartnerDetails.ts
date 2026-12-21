import { useQuery } from '@tanstack/react-query';
import type { OctapClient } from '@octap/internal-sdk';
import { useAuth } from '@octap/shared/authentication';
import type { ChangeRequest } from '../requests/types';

export type OrganizationRequest = NonNullable<
  Awaited<ReturnType<OctapClient['platform']['listOrganizationRequests']>>['data']
>[number];

/** One organization, as the details page and the review dialogs read it. */
export function usePartnerOrganization(organizationId: string) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['partners', 'organization', organizationId],
    queryFn: async () => {
      const result = await client.platform.detailOrganizations({ id: organizationId });
      if (result.error) throw result.error;
      return result.data;
    },
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
  });
}

/** Every change request about this organization, newest first. */
export function usePartnerChangeRequests(organizationId: string) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['partners', 'change-requests', organizationId],
    queryFn: async () => {
      const requests: ChangeRequest[] = [];
      let cursor: string | undefined;
      do {
        const response = await client.platform.listChangeRequests({
          organizationId,
          limit: 100,
          cursor,
        });
        if (response.error) throw response.error;
        requests.push(...response.data.items);
        cursor = response.data.nextCursor ?? undefined;
      } while (cursor);
      return requests;
    },
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
  });
}

/** The applications that asked for this organization: Core lists them all, so they're filtered. */
export function usePartnerApplications(organizationId: string) {
  const { api: client } = useAuth();
  return useQuery({
    queryKey: ['partners', 'organization-requests', organizationId],
    queryFn: async () => {
      const response = await client.platform.listOrganizationRequests({});
      if (response.error) throw response.error;
      return response.data.filter((request) => request.organizationId === organizationId);
    },
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
  });
}

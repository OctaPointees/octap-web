import { useMemo } from 'react';
import { unwrap, useAuth } from '@octap/shared/authentication';
import type { RequestLogSource } from '@octap/shared/request-log';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

/**
 * This organization's request log, for its Owner and Developers. The reads and the live tail are
 * shared with the admin portal's (`@octap/shared/request-log`); this says where to read.
 */
export function useRequestLogSource(): RequestLogSource {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMemo(
    () => ({
      key: ['console', 'organization', organizationId],
      list: (query) => unwrap(api.console.listRequestLogs({ organizationId, ...query })),
      summary: (query) => unwrap(api.console.summary({ organizationId, ...query })),
      timeseries: (query) => unwrap(api.console.timeseries({ organizationId, ...query })),
      errors: (query) => unwrap(api.console.errors({ organizationId, ...query })),
      detail: (requestId) => unwrap(api.console.detailRequestLogs({ organizationId, requestId })),
      tail: (query) => unwrap(api.console.tail({ organizationId, ...query })),
    }),
    [api, organizationId],
  );
}

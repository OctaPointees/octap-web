import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { expiryWindow, type ExpiryBucket } from '../domain/pointsExpiry';

/**
 * Points held, expired unused and about to expire, with a chart either side of today. Its own
 * window, not the page's period: points expiring next month matter whatever period is picked.
 */
export function usePointsExpiry(bucket: ExpiryBucket, now: number) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const { from, to } = expiryWindow(bucket, now);
  return useQuery({
    queryKey: [
      'console',
      'organization',
      organizationId,
      'analytics',
      'points-expiry',
      bucket,
      from,
    ] as const,
    queryFn: () => unwrap(api.console.pointsExpiryReport({ organizationId, bucket, from, to })),
    placeholderData: keepPreviousData,
  });
}

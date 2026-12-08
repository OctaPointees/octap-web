import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import type { CopyStatus } from '../domain/copies';
import { rewardKeys } from './useRewards';

const PAGE_SIZE = 25;

export interface CopyFilters {
  statuses: CopyStatus[];
  /** A serial code prefix, any case. */
  serial: string;
}

/**
 * One voucher's copies, newest first, a page at a time. Live updates mark them stale when a copy is
 * issued, confirmed or used, so the table on screen reads them again by itself.
 */
export function useVoucherCopies(voucherId: string, filters: CopyFilters) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const serial = filters.serial.trim();
  return useInfiniteQuery({
    queryKey: [...rewardKeys.copies(organizationId, voucherId), filters.statuses, serial],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.console.copies({
          organizationId,
          id: voucherId,
          status: filters.statuses.length ? filters.statuses.join(',') : undefined,
          serial: serial || undefined,
          limit: PAGE_SIZE,
          cursor: pageParam,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // A new filter keeps the old rows on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  });
}

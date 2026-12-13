import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  CHANGED_PART,
  historyParams,
  holds,
  utcDay,
  type DayCheck,
  type HistoryFilters,
  sealedFacts,
} from '../domain/audit';
import { t } from '@octap/shared/i18n';

const PAGE_SIZE = 50;
const DAYS_PAGE_SIZE = 30;

// Not under `…/evidence`: that key belongs to the evidence view's ledger records (OCT-328), which
// live updates mark stale.
export const auditKeys = {
  history: (organizationId: string, filters: HistoryFilters) =>
    ['console', 'organization', organizationId, 'audit-log', filters] as const,
  days: (organizationId: string) =>
    ['console', 'organization', organizationId, 'sealed-days'] as const,
  day: (organizationId: string, periodId: string) =>
    [...auditKeys.days(organizationId), periodId] as const,
};

/** Who did what, newest first, a page at a time. Core lets only the Owner read it. */
export function useActionHistory(filters: HistoryFilters) {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useInfiniteQuery({
    queryKey: [...auditKeys.history(organizationId, filters), owner],
    initialPageParam: undefined as string | undefined,
    // A Business Developer reads the integration's part: Core filters it to that.
    queryFn: ({ pageParam }) =>
      unwrap(
        api.console.listAuditLog({
          organizationId,
          ...historyParams(filters, owner),
          cursor: pageParam,
          limit: PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** The sealed days, newest first. */
export function useSealedDays() {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useInfiniteQuery({
    queryKey: auditKeys.days(organizationId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.console.listEvidence({ organizationId, cursor: pageParam, limit: DAYS_PAGE_SIZE }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: owner,
  });
}

/**
 * The sealed day that holds `at`, for a link from a transaction's evidence. Core lists days newest
 * first with no lookup by time, so this reads earlier pages until it passes `at`. `found` is null
 * when no day holds it, which means the day has not been sealed yet.
 */
export function useSealedDayAt(at: string | null) {
  const days = useSealedDays();
  const rows = days.data?.pages.flatMap((page) => page.items) ?? [];
  const found = at ? (rows.find((day) => holds(day, at)) ?? null) : null;
  const oldest = rows.at(-1);
  // Keep reading while the oldest day read so far is still after `at`.
  const more =
    !!at &&
    !found &&
    days.hasNextPage &&
    (!oldest || Date.parse(oldest.periodStart) > Date.parse(at));
  const { fetchNextPage, isFetchingNextPage } = days;
  useEffect(() => {
    if (more && !isFetchingNextPage) void fetchNextPage();
  }, [more, isFetchingNextPage, fetchNextPage]);
  return { found, searching: !!at && (days.isPending || more), error: days.error };
}

/** One day: when and where it was sealed. */
export function useSealedDay(periodId: string | null) {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useQuery({
    queryKey: auditKeys.day(organizationId, periodId ?? ''),
    queryFn: () => unwrap(api.console.detailEvidence({ organizationId, periodId: periodId ?? '' })),
    enabled: owner && !!periodId,
  });
}

/**
 * Checks a day in the browser. Core sends the day as sealed and as recomputed now; the seal itself
 * is read straight from the public ledger, so "match" never rests on OctaP's word. A failure to
 * read the ledger is its own outcome, never a pass. The checker loads only when it is used.
 */
export function useCheckDay() {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  return useMutation({
    // A check changes nothing in OctaP.
    meta: { invalidates: [] },
    mutationFn: async (periodId: string): Promise<DayCheck> => {
      const recomputation = await unwrap(api.console.verification({ organizationId, periodId }));
      if (!recomputation.seal) throw new Error(t('audit.useAudit.thisDayIsNotSealedYet'));
      const checkedAt = new Date().toISOString();
      let result;
      try {
        const { suiSealReader, verifyRecomputation } = await import('@octap/verify');
        result = await verifyRecomputation(
          // The SDK types the format as any string; the checker itself refuses a wrong one.
          recomputation as Parameters<typeof verifyRecomputation>[0],
          suiSealReader(recomputation.seal.network),
        );
      } catch {
        return { verdict: 'unreadable', checkedAt };
      }
      return result.result === 'MATCH'
        ? { verdict: 'match', checkedAt }
        : {
            verdict: 'changed',
            reasons: result.mismatched.map((part) => CHANGED_PART[part]),
            checkedAt,
          };
    },
  });
}

/** The facts a sealed day holds, read from its file once the Owner opens the list. */
export function useSealedFacts(periodId: string, enabled: boolean) {
  const { api } = useAuth();
  const { organizationId, owner } = useOrganization();
  return useQuery({
    queryKey: [...auditKeys.day(organizationId, periodId), 'facts'] as const,
    queryFn: async () =>
      sealedFacts(await unwrap(api.console.bundle({ organizationId, periodId }))),
    enabled: owner && enabled,
    // A sealed day never changes.
    staleTime: Infinity,
  });
}

/** Saves the day's file for an auditor, with the facts exactly as Core sends them. */
/** Every sealed day in one file, for `npx @octap/verify history`. */
export function useDownloadHistory() {
  const { api } = useAuth();
  const { organizationId, slug } = useOrganization();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async () => {
      const history = await unwrap(api.console.fullHistory({ organizationId }));
      const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `octap-history-${slug}-${utcDay(history.exportedAt)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
}

export function useDownloadDay() {
  const { api } = useAuth();
  const { organizationId, slug } = useOrganization();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async (periodId: string) => {
      const bundle = await unwrap(api.console.bundle({ organizationId, periodId }));
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `octap-records-${slug}-${utcDay(bundle.manifest.periodStart)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
}

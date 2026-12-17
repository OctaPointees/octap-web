import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useAuditScope } from '../context/AuditScope';
import {
  CHANGED_PART,
  DRIVE_OUTCOME_PARAM,
  historyParams,
  holds,
  utcDay,
  type DayCheck,
  type HistoryFilters,
  sealedFacts,
} from '../domain/audit';
import { notify } from '@octap/shared/components';
import { currentLanguage, t } from '@octap/shared/i18n';
import { pickDriveFolder } from '../domain/googlePicker';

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
  drive: (organizationId: string) =>
    ['console', 'organization', organizationId, 'evidence-drive'] as const,
};

/** Who did what, newest first, a page at a time. Core lets only the Owner read it. */
export function useActionHistory(filters: HistoryFilters) {
  const { api } = useAuth();
  const { organizationId, owner } = useAuditScope();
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
  const { organizationId, owner } = useAuditScope();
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
  const { organizationId, owner } = useAuditScope();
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
  const { organizationId } = useAuditScope();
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
  const { organizationId, owner } = useAuditScope();
  return useQuery({
    queryKey: [...auditKeys.day(organizationId, periodId), 'facts'] as const,
    queryFn: async () =>
      sealedFacts(await unwrap(api.console.bundle({ organizationId, periodId }))),
    enabled: owner && enabled,
    // A sealed day never changes.
    staleTime: Infinity,
  });
}

/** Every sealed day in one file, for `npx @octap/verify history`. */
export function useDownloadHistory() {
  const { api } = useAuth();
  const { organizationId, slug } = useAuditScope();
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

/** Saves the day's file for an auditor, with the facts exactly as Core sends them. */
export function useDownloadDay() {
  const { api } = useAuth();
  const { organizationId, slug } = useAuditScope();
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

/** The Owner's own copy in Google Drive: connected or not, and how far saving has got. */
export function useDriveCopy() {
  const { api } = useAuth();
  const { organizationId, owner, archived } = useAuditScope();
  return useQuery({
    queryKey: auditKeys.drive(organizationId),
    queryFn: () => unwrap(api.console.driveStatus({ organizationId })),
    // An archived organization's copy is no longer read or saved (#19).
    enabled: owner && !archived,
    // Saving follows each seal; a minute is soon enough to see it move.
    refetchInterval: 60_000,
  });
}

/**
 * Sends the Owner to Google to allow the copy. Google brings them back to this page, with
 * `?drive=` saying how it went.
 */
export function useConnectDrive() {
  const { api } = useAuth();
  const { organizationId } = useAuditScope();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async () => {
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.delete(DRIVE_OUTCOME_PARAM);
      const { url } = await unwrap(
        api.console.connectDrive({ organizationId, body: { returnUrl: returnUrl.toString() } }),
      );
      window.location.assign(url);
    },
    onError: (error) => notify.error(error, t('audit.driveCopy.connectFailed')),
  });
}

/**
 * Where the copy is saved: Google's picker for a folder or a company's shared drive, or `myDrive`
 * for the account's own My Drive. Resolves false when the Owner closes the picker. Core then saves
 * every sealed day into an "OctaP records" folder there.
 */
export function useChooseDriveFolder() {
  const { api } = useAuth();
  const { organizationId } = useAuditScope();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: async (where: 'picker' | 'myDrive') => {
      let folderId: string | null = null;
      if (where === 'picker') {
        const session = await unwrap(api.console.drivePicker({ organizationId }));
        folderId = await pickDriveFolder(session, {
          title: t('audit.driveCopy.pickerTitle'),
          locale: currentLanguage() === 'vi' ? 'vi' : 'en',
        });
        if (!folderId) return false;
      }
      const status = await unwrap(
        api.console.chooseDriveFolder({ organizationId, body: { folderId } }),
      );
      queryClient.setQueryData(auditKeys.drive(organizationId), status);
      return true;
    },
    onSuccess: (chosen) => {
      if (chosen) notify.success(t('audit.driveCopy.folderChosen'));
    },
    onError: (error) => notify.error(error, t('audit.driveCopy.folderNotChosen')),
  });
}

/** Stops new copies. The files already saved stay in the Owner's Drive. */
export function useDisconnectDrive() {
  const { api } = useAuth();
  const { organizationId } = useAuditScope();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { invalidates: [] },
    mutationFn: () => unwrap(api.console.disconnectDrive({ organizationId })),
    onSuccess: (status) => {
      queryClient.setQueryData(auditKeys.drive(organizationId), status);
      notify.success(t('audit.driveCopy.disconnected'));
    },
    onError: (error) => notify.error(error, t('audit.driveCopy.disconnectFailed')),
  });
}

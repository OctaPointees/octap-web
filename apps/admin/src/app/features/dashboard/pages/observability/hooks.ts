import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type {
  OctapClient,
  PlatformObservabilityOrganizationAuditLogParams,
  PlatformRequestLogEntry,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import {
  isForbidden,
  isNotFound,
  requestLogParams,
  type FigureSort,
  type Period,
  type RequestLogFilters,
} from './domain';

/** Asking again won't change a refusal or a missing organization: only other failures retry. */
const retry = (count: number, error: unknown) =>
  count < 2 && !isForbidden(error) && !isNotFound(error);

/** Rows per page of the audit log and the request log. */
export const PAGE_SIZE = 50;
/** How often the live tail asks Core for new calls. */
const TAIL_POLL_MS = 3_000;
/** The live tail keeps this many calls on screen, newest first. */
const TAIL_KEEP = 200;

type AuditLogFilters = Omit<
  PlatformObservabilityOrganizationAuditLogParams,
  'limit' | 'cursor' | 'from' | 'to'
>;

export const observabilityKeys = {
  all: ['platform', 'observability'] as const,
  organizations: () => [...observabilityKeys.all, 'organizations'] as const,
  platformSummary: (period: Period) =>
    [...observabilityKeys.all, 'analytics', 'summary', period] as const,
  figures: (period: Period, sort: FigureSort, page: number) =>
    [...observabilityKeys.all, 'analytics', 'organizations', period, sort, page] as const,
  organizationSummary: (organizationId: string, period: Period) =>
    [...observabilityKeys.all, 'analytics', 'organization', organizationId, period] as const,
  auditLog: (organizationId: string, period: Period | null, filters: AuditLogFilters) =>
    [...observabilityKeys.all, 'audit-log', organizationId, period, filters] as const,
  requestLogs: (scope: RequestLogScope, page: number) =>
    [...observabilityKeys.all, 'request-logs', 'list', scope, page] as const,
  requestLogSummary: (scope: RequestLogScope) =>
    [...observabilityKeys.all, 'request-logs', 'summary', scope] as const,
  requestLogTimeseries: (scope: RequestLogScope) =>
    [...observabilityKeys.all, 'request-logs', 'timeseries', scope] as const,
  requestLogErrors: (scope: RequestLogScope) =>
    [...observabilityKeys.all, 'request-logs', 'errors', scope] as const,
  requestLog: (requestId: string) =>
    [...observabilityKeys.all, 'request-logs', 'detail', requestId] as const,
};

/* ------------------------------------------------------------------- Scope */

/**
 * The organization the pages look at, kept in the address as `?organization=`, so it carries from
 * one tab to the next and a link opens the same view. `null`: the whole platform.
 */
export function useOrganizationScope() {
  const [params, setParams] = useSearchParams();
  const organizationId = params.get('organization');
  const setOrganizationId = useCallback(
    (id: string | null) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (id) next.set('organization', id);
          else next.delete('organization');
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  return [organizationId, setOrganizationId] as const;
}

async function listAllOrganizations(api: OctapClient) {
  const items = [];
  let cursor: string | undefined;
  do {
    const page = await unwrap(api.platform.listOrganizations({ limit: 100, cursor }));
    items.push(...page.items.map(({ id, name, slug, status }) => ({ id, name, slug, status })));
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

/** Every organization, by name, for the organization picker. */
export function useOrganizations() {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.organizations(),
    retry,
    queryFn: () => listAllOrganizations(api),
    staleTime: 5 * 60_000,
  });
}

/* ---------------------------------------------------------------- Analytics */

/** Totals across every organization, with how many were active. */
export function usePlatformSummary(period: Period, enabled: boolean) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.platformSummary(period),
    retry,
    queryFn: () => unwrap(api.platform.platformSummary(period)),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Each organization's figures, dormant ones included, sorted and paged by Core. */
export function useOrganizationFigures(
  period: Period,
  sort: FigureSort,
  page: number,
  enabled: boolean,
) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.figures(period, sort, page),
    retry,
    queryFn: () =>
      unwrap(api.platform.organizationFigures({ ...period, sort, page, limit: PAGE_SIZE })),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** One organization's summary: the same one its Owner sees on Insights. */
export function useOrganizationSummary(organizationId: string | null, period: Period) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.organizationSummary(organizationId ?? '', period),
    retry,
    queryFn: () =>
      unwrap(api.platform.organizationSummary({ organizationId: organizationId ?? '', ...period })),
    placeholderData: keepPreviousData,
    enabled: !!organizationId,
  });
}

/* ---------------------------------------------------------------- Audit log */

/**
 * One organization's audit log, newest first, a page at a time. Each page read is recorded in
 * that log as `platform.audit_log.read`, so the organization sees that OctaP looked.
 */
export function useAuditLog(
  organizationId: string | null,
  period: Period | null,
  filters: AuditLogFilters,
) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: observabilityKeys.auditLog(organizationId ?? '', period, filters),
    initialPageParam: undefined as string | undefined,
    retry,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.organizationAuditLog({
          organizationId: organizationId ?? '',
          ...filters,
          ...(period ?? {}),
          cursor: pageParam,
          limit: PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!organizationId,
    // Every read is recorded in the organization's log: don't read it again behind the admin's back.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/* -------------------------------------------------------------- Request log */

/** What every request-log read shares: the organization (or none), the period and the filters. */
export interface RequestLogScope {
  organizationId: string | null;
  period: Period;
  filters: RequestLogFilters;
}

function scopeParams({ organizationId, period, filters }: RequestLogScope) {
  return {
    ...(organizationId ? { organizationId } : {}),
    ...period,
    ...requestLogParams(filters),
  };
}

/**
 * Narrowed to an organization, each request-log read is recorded in its audit log; across the
 * platform it isn't. Either way, read once per view rather than on every focus.
 */
const ONCE = { staleTime: 60_000, refetchOnWindowFocus: false } as const;

export function useRequestLogs(scope: RequestLogScope, page: number) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.requestLogs(scope, page),
    retry,
    queryFn: () =>
      unwrap(api.platform.requestLogList({ ...scopeParams(scope), page, limit: PAGE_SIZE })),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Request count, error rate and latency, with the busiest organizations, keys and routes. */
export function useRequestLogSummary(scope: RequestLogScope) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.requestLogSummary(scope),
    retry,
    queryFn: () => unwrap(api.platform.requestLogSummary(scopeParams(scope))),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Calls per bucket for the traffic chart. Core picks the interval: at most 120 buckets. */
export function useRequestLogTimeseries(scope: RequestLogScope) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.requestLogTimeseries(scope),
    retry,
    queryFn: () => unwrap(api.platform.requestLogTimeseries(scopeParams(scope))),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Failed calls grouped by endpoint, status and error code, most frequent first. */
export function useRequestLogErrors(scope: RequestLogScope) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.requestLogErrors(scope),
    retry,
    queryFn: () => unwrap(api.platform.requestLogErrors(scopeParams(scope))),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** One call with its error body. Recorded in the organization that made it. */
export function useRequestLog(requestId: string | null) {
  const { api } = useAuth();
  return useQuery({
    queryKey: observabilityKeys.requestLog(requestId ?? ''),
    retry,
    queryFn: () => unwrap(api.platform.requestLog({ requestId: requestId ?? '' })),
    enabled: !!requestId,
    staleTime: Infinity,
  });
}

/**
 * Calls as they arrive, newest first, while the caller is mounted. Core's tail is a cursor to poll:
 * the first call starts now, each answer carries the next cursor. A stream rather than a cached
 * read, so the rows live here, and changing the organization or filters starts a new tail. Narrowed
 * to one organization, Core records the tail there once, when it opens.
 */
export function useRequestLogTail(organizationId: string | null, filters: RequestLogFilters) {
  const { api } = useAuth();
  const [attempt, setAttempt] = useState(0);
  // Status, method, route and category, without the period: a tail always starts now.
  const params = JSON.stringify({
    ...(organizationId ? { organizationId } : {}),
    ...requestLogParams(filters),
  });
  // Each tail is one organization, filters and attempt: what another tail read isn't shown.
  const tailKey = `${params}#${attempt}`;
  const [state, setState] = useState<{
    key: string;
    rows: PlatformRequestLogEntry[];
    error: unknown;
  }>({ key: tailKey, rows: [], error: null });

  useEffect(() => {
    let stopped = false;
    let cursor: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      const { data, error } = await api.platform.requestLogTail({
        // Parsed back from the key the effect depends on, so the tail restarts when it changes.
        ...(JSON.parse(params) as Record<string, string>),
        cursor,
      });
      if (stopped) return;
      if (error) {
        setState({ key: tailKey, rows: [], error });
        return;
      }
      cursor = data.cursor;
      // Core returns the oldest first; the tail shows the newest on top.
      const fresh = [...data.items].reverse();
      setState((current) => ({
        key: tailKey,
        rows: [...fresh, ...(current.key === tailKey ? current.rows : [])].slice(0, TAIL_KEEP),
        error: null,
      }));
      timer = setTimeout(() => void poll(), TAIL_POLL_MS);
    };
    void poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [api, params, tailKey]);

  const current = state.key === tailKey;
  return {
    rows: current ? state.rows : [],
    error: current ? state.error : null,
    retry: () => setAttempt((n) => n + 1),
  };
}

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type {
  OctapClient,
  PlatformObservabilityOrganizationAuditLogParams,
  PlatformObservabilityPlatformAuditLogParams,
  PlatformObservabilityRequestLogResponse,
  PlatformObservabilityRequestLogSummaryResponse,
  PlatformRequestLogEntry,
  PlatformRequestLogErrorGroup,
} from '@octap/internal-sdk';
import { unwrap, useAuth } from '@octap/shared/authentication';
import * as requestLog from '@octap/shared/request-log';
import {
  isForbidden,
  isNotFound,
  type FigureSort,
  type Period,
  type RequestLogFilters,
} from './domain';

/** Asking again won't change a refusal or a missing organization: only other failures retry. */
const retry = (count: number, error: unknown) =>
  count < 2 && !isForbidden(error) && !isNotFound(error);

/** Rows per page of the audit log and the request log. */
export const PAGE_SIZE = 50;

type AuditLogFilters = Omit<
  PlatformObservabilityOrganizationAuditLogParams,
  'limit' | 'cursor' | 'from' | 'to'
>;

type PlatformAuditLogFilters = Omit<
  PlatformObservabilityPlatformAuditLogParams,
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
  platformAuditLog: (period: Period | null, filters: PlatformAuditLogFilters) =>
    [...observabilityKeys.all, 'platform-audit-log', period, filters] as const,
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

/**
 * The platform's own audit log, newest first, a page at a time: what System Admins did to the
 * platform itself (license plans, API key blocks). Reading it is not recorded anywhere.
 */
export function usePlatformAuditLog(period: Period | null, filters: PlatformAuditLogFilters) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: observabilityKeys.platformAuditLog(period, filters),
    initialPageParam: undefined as string | undefined,
    retry,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.platform.platformAuditLog({
          ...filters,
          ...(period ?? {}),
          cursor: pageParam,
          limit: PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/* -------------------------------------------------------------- Request log */

/** The platform's request log answers with the organization that made each call. */
interface PlatformShapes extends requestLog.RequestLogShapes {
  entry: PlatformRequestLogEntry;
  summary: PlatformObservabilityRequestLogSummaryResponse;
  errorGroup: PlatformRequestLogErrorGroup;
  detail: PlatformObservabilityRequestLogResponse;
}

/**
 * The request log across organizations, or narrowed to one. Narrowed, each read is recorded in its
 * audit log; across the platform it isn't. The views and their reads are shared with the console's
 * (`@octap/shared/request-log`).
 */
function usePlatformRequestLog(
  organizationId: string | null,
): requestLog.RequestLogSource<PlatformShapes> {
  const { api } = useAuth();
  return useMemo(() => {
    const scope = organizationId ? { organizationId } : {};
    return {
      key: [...observabilityKeys.all, scope],
      list: (query) => unwrap(api.platform.requestLogList({ ...scope, ...query })),
      summary: (query) => unwrap(api.platform.requestLogSummary({ ...scope, ...query })),
      timeseries: (query) => unwrap(api.platform.requestLogTimeseries({ ...scope, ...query })),
      errors: (query) => unwrap(api.platform.requestLogErrors({ ...scope, ...query })),
      detail: (requestId) => unwrap(api.platform.requestLog({ requestId })),
      tail: (query) => unwrap(api.platform.requestLogTail({ ...scope, ...query })),
    };
  }, [api, organizationId]);
}

/** What every request-log read shares: the organization (or none), the period and the filters. */
export interface RequestLogScope extends requestLog.RequestLogScope {
  organizationId: string | null;
}

export function useRequestLogs(scope: RequestLogScope, page: number) {
  return requestLog.useRequestLogs(usePlatformRequestLog(scope.organizationId), scope, page);
}

/** Request count, error rate and latency, with the busiest organizations, keys and routes. */
export function useRequestLogSummary(scope: RequestLogScope) {
  return requestLog.useRequestLogSummary(usePlatformRequestLog(scope.organizationId), scope);
}

export function useRequestLogTimeseries(scope: RequestLogScope) {
  return requestLog.useRequestLogTimeseries(usePlatformRequestLog(scope.organizationId), scope);
}

export function useRequestLogErrors(scope: RequestLogScope) {
  return requestLog.useRequestLogErrors(usePlatformRequestLog(scope.organizationId), scope);
}

/** One call with its error body. Recorded in the organization that made it. */
export function useRequestLog(requestId: string | null) {
  return requestLog.useRequestLog(usePlatformRequestLog(null), requestId);
}

/** Calls as they arrive. Narrowed to one organization, Core records the tail there once. */
export function useRequestLogTail(organizationId: string | null, filters: RequestLogFilters) {
  return requestLog.useRequestLogTail(usePlatformRequestLog(organizationId), filters);
}

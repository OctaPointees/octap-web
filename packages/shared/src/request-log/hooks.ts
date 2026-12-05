import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isForbidden, isNotFound, requestLogParams, type RequestLogFilters } from './model';
import type {
  RequestLogPeriod,
  RequestLogQuery,
  RequestLogShapes,
  RequestLogSource,
} from './source';

/** Rows per page of the request log. */
export const REQUEST_LOG_PAGE_SIZE = 50;
/** How often the live tail asks Core for new calls. */
const TAIL_POLL_MS = 3_000;
/** The live tail keeps this many calls on screen, newest first. */
const TAIL_KEEP = 200;

/** Asking again won't change a refusal or a call that is gone: only other failures retry. */
const retry = (count: number, error: unknown) =>
  count < 2 && !isForbidden(error) && !isNotFound(error);

/**
 * Reads on the request log can be recorded in the organization's audit log (a System Admin's are),
 * so each is read once per view rather than on every focus.
 */
const ONCE = { staleTime: 60_000, refetchOnWindowFocus: false } as const;

/** What every read but the tail shares: the window and the filters. */
export interface RequestLogScope {
  period: RequestLogPeriod;
  filters: RequestLogFilters;
}

const query = ({ period, filters }: RequestLogScope): RequestLogQuery => ({
  ...period,
  ...requestLogParams(filters),
});

// The source's key first, so two sources never share an answer.
const keyOf = (source: RequestLogSource<RequestLogShapes>, ...rest: unknown[]) => [
  ...source.key,
  'request-logs',
  ...rest,
];

/** One page of calls, newest first. */
export function useRequestLogs<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  scope: RequestLogScope,
  page: number,
) {
  return useQuery({
    queryKey: keyOf(source, 'list', scope, page),
    retry,
    queryFn: () => source.list({ ...query(scope), page, limit: REQUEST_LOG_PAGE_SIZE }),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Request count, error rate and latency, with the busiest keys and routes. */
export function useRequestLogSummary<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  scope: RequestLogScope,
) {
  return useQuery({
    queryKey: keyOf(source, 'summary', scope),
    retry,
    queryFn: () => source.summary(query(scope)),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Calls per bucket for the traffic chart. Core picks the interval: at most 120 buckets. */
export function useRequestLogTimeseries(
  source: RequestLogSource<RequestLogShapes>,
  scope: RequestLogScope,
) {
  return useQuery({
    queryKey: keyOf(source, 'timeseries', scope),
    retry,
    queryFn: () => source.timeseries(query(scope)),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** Failed calls grouped by endpoint, status and error code, most frequent first. */
export function useRequestLogErrors<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  scope: RequestLogScope,
) {
  return useQuery({
    queryKey: keyOf(source, 'errors', scope),
    retry,
    queryFn: () => source.errors(query(scope)),
    placeholderData: keepPreviousData,
    ...ONCE,
  });
}

/** One call with its error body. */
export function useRequestLog<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  requestId: string | null,
) {
  return useQuery({
    queryKey: keyOf(source, 'detail', requestId ?? ''),
    retry,
    queryFn: () => source.detail(requestId ?? ''),
    enabled: !!requestId,
    staleTime: Infinity,
  });
}

/**
 * Calls as they arrive, newest first, while the caller is mounted. Core's tail is a cursor to poll:
 * the first call starts now, each answer carries the next cursor. A stream rather than a cached
 * read, so the rows live here, and changing the source or the filters starts a new tail.
 */
export function useRequestLogTail<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  filters: RequestLogFilters,
) {
  const [attempt, setAttempt] = useState(0);
  // The filters without the period: a tail always starts now.
  const params = JSON.stringify(requestLogParams(filters));
  // Each tail is one source, filters and attempt: what another tail read isn't shown.
  const tailKey = `${JSON.stringify(source.key)}${params}#${attempt}`;
  const [state, setState] = useState<{ key: string; rows: T['entry'][]; error: unknown }>({
    key: tailKey,
    rows: [],
    error: null,
  });

  useEffect(() => {
    let stopped = false;
    let cursor: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const page = await source.tail({
          // Parsed back from the key the effect depends on, so the tail restarts when it changes.
          ...(JSON.parse(params) as Omit<RequestLogQuery, 'from' | 'to'>),
          cursor,
        });
        if (stopped) return;
        cursor = page.cursor;
        // Core returns the oldest first; the tail shows the newest on top.
        const fresh = [...page.items].reverse() as T['entry'][];
        setState((current) => ({
          key: tailKey,
          rows: [...fresh, ...(current.key === tailKey ? current.rows : [])].slice(0, TAIL_KEEP),
          error: null,
        }));
        timer = setTimeout(() => void poll(), TAIL_POLL_MS);
      } catch (error) {
        if (!stopped) setState({ key: tailKey, rows: [], error });
      }
    };
    void poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [source, params, tailKey]);

  const current = state.key === tailKey;
  return {
    rows: current ? state.rows : [],
    error: current ? state.error : null,
    retry: () => setAttempt((n) => n + 1),
  };
}

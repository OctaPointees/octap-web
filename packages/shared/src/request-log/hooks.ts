import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isForbidden, isNotFound, requestLogParams, type RequestLogFilters } from './model';
import { mergeTail } from './tail';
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
 *
 * It pauses while the browser tab is hidden and picks up from the same cursor when it shows again,
 * so a tab left open in the background costs Core nothing and no call is missed. A failed poll
 * keeps the rows on screen and stops until `retry`, which resumes from the same cursor.
 */
export function useRequestLogTail<T extends RequestLogShapes>(
  source: RequestLogSource<T>,
  filters: RequestLogFilters,
) {
  // The filters without the period: a tail always starts now.
  const params = JSON.stringify(requestLogParams(filters));
  // One tail per source and filters: rows and the cursor belong to it.
  const tailKey = `${JSON.stringify(source.key)}${params}`;
  const [attempt, setAttempt] = useState(0);
  const cursor = useRef<{ key: string; value?: string }>({ key: tailKey });
  const [state, setState] = useState<{ key: string; rows: T['entry'][]; error: unknown }>({
    key: tailKey,
    rows: [],
    error: null,
  });

  useEffect(() => {
    if (cursor.current.key !== tailKey) cursor.current = { key: tailKey };
    let stopped = false;
    let polling = false;
    let failed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (stopped || failed || polling || document.hidden) return;
      polling = true;
      try {
        const page = await source.tail({
          // Parsed back from the key the effect depends on, so the tail restarts when it changes.
          ...(JSON.parse(params) as Omit<RequestLogQuery, 'from' | 'to'>),
          cursor: cursor.current.value,
        });
        if (stopped) return;
        cursor.current = { key: tailKey, value: page.cursor };
        setState((current) => ({
          key: tailKey,
          rows: mergeTail(current.key === tailKey ? current.rows : [], page.items),
          error: null,
        }));
        timer = setTimeout(() => void poll(), TAIL_POLL_MS);
      } catch (error) {
        if (stopped) return;
        failed = true;
        // Keep what is on screen: the reader may be looking at it.
        setState((current) => ({
          key: tailKey,
          rows: current.key === tailKey ? current.rows : [],
          error,
        }));
      } finally {
        polling = false;
      }
    };
    // Back in view: ask at once rather than wait out a timer set before it was hidden.
    const onVisibility = () => {
      if (document.hidden) return;
      clearTimeout(timer);
      void poll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    void poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [source, params, tailKey, attempt]);

  const current = state.key === tailKey;
  return {
    rows: current ? state.rows : [],
    error: current ? state.error : null,
    /** Resumes after a failure, from where the tail stopped. */
    retry: () => {
      setState((now) => ({ ...now, error: null }));
      setAttempt((n) => n + 1);
    },
  };
}

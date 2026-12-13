import { useCallback } from 'react';
import { useLocation } from 'react-router';
import { readTraceKey, readTrail, traceSearch, trailOnward } from '../domain/trace';

/** A link that opens the trace of `key` over the page that is open, keeping its filters. */
export function useTraceLink() {
  const { pathname, search } = useLocation();
  return useCallback((key: string) => `${pathname}${traceSearch(search, key)}`, [pathname, search]);
}

/**
 * The history state a Trace link carries: the trail of a trace left for this page, so Back and
 * closing still know where the Owner came from. Nothing when no trace led here.
 */
export function useTrailState() {
  const { state } = useLocation();
  const trail = readTrail(state);
  return trail.back.length ? { traceTrail: trail } : undefined;
}

/** The history state for leaving the open trace through one of its links. */
export function useTrailOnward() {
  const { pathname, search, state } = useLocation();
  return readTraceKey(new URLSearchParams(search))
    ? trailOnward(readTrail(state), `${pathname}${search}`)
    : undefined;
}

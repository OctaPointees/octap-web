import { useCallback } from 'react';
import { useLocation } from 'react-router';
import { traceSearch } from '../domain/trace';

/** A link that opens the trace of `key` over the page that is open, keeping its filters. */
export function useTraceLink() {
  const { pathname, search } = useLocation();
  return useCallback((key: string) => `${pathname}${traceSearch(search, key)}`, [pathname, search]);
}

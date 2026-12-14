import { useState } from 'react';
import { useLocation, type To } from 'react-router';

/**
 * A list passes its URL filters to the page it opens, so that page's Back link returns to the same
 * view. Without them (a shared link, a reload elsewhere) Back opens the plain list.
 */
export function useListState() {
  const { search } = useLocation();
  return { listSearch: search };
}

/** Where a detail page's Back link goes: its list, with the filters it was opened from. */
export function useBackToList(): To {
  const { state } = useLocation();
  // Read once: the page's own params (a tab, a filter) change later without this state.
  const [search] = useState(() => {
    const value = (state as { listSearch?: unknown } | null)?.listSearch;
    return typeof value === 'string' ? value : '';
  });
  return { pathname: '..', search };
}

import { useMemo, useState } from 'react';
import { matchPath, useLocation, type To } from 'react-router';
import type { OrganizationPage } from '@/app/organization/utils';
import { t } from '@octap/shared/i18n';
import { PAGES } from './pages';

/** The page a link was followed from: where Back on the page it opened returns to. */
export interface CameFrom {
  pathname: string;
  search: string;
  label: string;
  /** That page's own history state, so its own Back still works after coming back. */
  state: unknown;
}

/** What Back on a page shows and where it goes. */
export interface BackLink {
  to: To;
  state?: unknown;
  label: string;
}

/**
 * The name Back shows for a page: an organization page by its menu name, anything deeper (one
 * voucher, a sealed day) by `label`, or plain "Back".
 */
function pageLabel(pathname: string, label?: string) {
  const match = matchPath('/organizations/:slug/:page?/*', pathname);
  const page = (match?.params.page ?? '') as OrganizationPage | '';
  const deeper = !!match?.params['*'];
  if (match && !deeper && PAGES[page]) return PAGES[page].label;
  return label ?? t('workspace.cameFrom.back');
}

/**
 * The history state a link to another page carries: the page that is open now, with its filters
 * and anything open over it, so that page's Back comes back here. `label` names a page deeper than
 * the menu's, such as one voucher.
 */
export function useCameFrom(label?: string): { cameFrom: CameFrom } {
  const { pathname, search, state } = useLocation();
  return useMemo(
    () => ({ cameFrom: { pathname, search, label: pageLabel(pathname, label), state } }),
    [pathname, search, state, label],
  );
}

function readCameFrom(state: unknown): CameFrom | null {
  const from = (state as { cameFrom?: Partial<CameFrom> } | null)?.cameFrom;
  if (!from || typeof from.pathname !== 'string' || typeof from.label !== 'string') return null;
  return {
    pathname: from.pathname,
    search: typeof from.search === 'string' ? from.search : '',
    label: from.label,
    state: from.state,
  };
}

/**
 * Back on a page any link can open: to the page it was opened from, or, with nothing to go by (a
 * pasted link, a reload), to `fallback`.
 */
export function useBackToCameFrom(fallback: BackLink): BackLink {
  const { pathname, state } = useLocation();
  // Read once per page: its own params change later without this state. The same route can go from
  // one record to another (a member found by search on a member's page), which reads it again.
  const [read, setRead] = useState(() => ({ pathname, from: readCameFrom(state) }));
  const current = read.pathname === pathname ? read : { pathname, from: readCameFrom(state) };
  if (current !== read) setRead(current);
  const { from } = current;
  if (!from) return fallback;
  return {
    to: { pathname: from.pathname, search: from.search },
    state: from.state,
    label: from.label,
  };
}

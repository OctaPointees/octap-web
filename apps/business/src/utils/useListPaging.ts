import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

interface ListPaging {
  /** The filters the pages belong to. */
  key: string;
  /** The cursor of every page opened so far; the last one is on screen. */
  cursors: string[];
}

const FIRST_PAGE = [''];

function readPaging(state: unknown, key: string): ListPaging | null {
  const paging = (state as { listPaging?: Partial<ListPaging> } | null)?.listPaging;
  if (paging?.key !== key || !Array.isArray(paging.cursors) || !paging.cursors.length) return null;
  return paging.cursors.every((cursor) => typeof cursor === 'string')
    ? { key, cursors: paging.cursors }
    : null;
}

/**
 * The pages of a list Core pages by cursor. They belong to one set of filters (`key`): new filters
 * start again at the first page. The history entry keeps them too, so coming back from a page the
 * list opened, by its Back link or the browser's, shows the same page of the list.
 */
export function useListPaging(key: string) {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const [paging, setPaging] = useState<ListPaging>(
    () => readPaging(state, key) ?? { key, cursors: FIRST_PAGE },
  );
  const cursors = paging.key === key ? paging.cursors : FIRST_PAGE;

  // Also after something opens or closes over the list (a trace, evidence), as that is a history
  // entry of its own without the pages.
  const kept = readPaging(state, key);
  const wanted = cursors.length > 1 ? JSON.stringify(cursors) : null;
  const saved = !!kept && kept.cursors.length > 1 ? JSON.stringify(kept.cursors) : null;
  useEffect(() => {
    if (wanted === saved) return;
    const next = { ...(state as Record<string, unknown> | null) };
    if (wanted) next.listPaging = { key, cursors: JSON.parse(wanted) as string[] };
    else delete next.listPaging;
    void navigate({ pathname, search, hash }, { replace: true, state: next });
  }, [wanted, saved, key, pathname, search, hash, state, navigate]);

  return {
    cursors,
    setCursors: (change: (stack: string[]) => string[]) =>
      setPaging({ key, cursors: change(cursors) }),
  };
}

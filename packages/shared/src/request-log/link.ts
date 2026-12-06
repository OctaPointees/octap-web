import { useSearchParams } from 'react-router';

/** The search parameter that opens one call of the request log by its request id. */
export const REQUEST_PARAM = 'request';

/**
 * The call the page's link has open, and how to open or close it. Opening adds to the history, so
 * Back closes the panel; the rest of the link stays as it was.
 */
export function useOpenedCall() {
  const [params, setParams] = useSearchParams();
  const opened = params.get(REQUEST_PARAM) || null;
  const open = (requestId: string) =>
    setParams((current) => {
      current.set(REQUEST_PARAM, requestId);
      return current;
    });
  const close = () =>
    setParams(
      (current) => {
        current.delete(REQUEST_PARAM);
        return current;
      },
      { replace: true },
    );
  return { opened, open, close };
}

/**
 * A link's search that opens this call in the request log, from an audit entry. Only a call made
 * with an API key is in the request log, so an entry by a person or by OctaP has none.
 */
export function apiCallSearch(entry: {
  actor: { type: string };
  requestId?: string | null;
}): string | null {
  if (entry.actor.type !== 'CREDENTIAL' || !entry.requestId) return null;
  return `?${new URLSearchParams({ [REQUEST_PARAM]: entry.requestId })}`;
}

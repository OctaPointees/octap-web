import { useLocation } from 'react-router';
import { useMemberSearch } from '@/app/members/hooks/useMembers';
import { traceHit } from '../domain/trace';

/**
 * The top bar's search: members, then "Trace …" for whatever was typed (an API call's request ID,
 * a transaction ID, a voucher serial, a Sui digest or an order reference), over the page open.
 */
export function useSearchWithTrace(q: string) {
  const members = useMemberSearch(q);
  const hit = traceHit(q, useLocation());
  return {
    data: hit ? [...(members.data ?? []), hit] : members.data,
    isFetching: members.isFetching,
  };
}

import { useLocation } from 'react-router';
import { useMemberSearch } from '@/app/members/hooks/useMembers';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { traceHit } from '../domain/trace';

/**
 * The top bar's search: members, then "Trace …" for whatever was typed (an API call's request ID,
 * a transaction ID, a voucher serial, a Sui digest or an order reference), over the page open.
 */
export function useSearchWithTrace(q: string) {
  const members = useMemberSearch(q);
  const hit = traceHit(q, useLocation());
  // A member opened from here comes back to the page the search was made over.
  const cameFrom = useCameFrom();
  const found = members.data?.map((result) => ({ ...result, state: cameFrom }));
  return {
    data: hit ? [...(found ?? []), hit] : found,
    isFetching: members.isFetching,
  };
}

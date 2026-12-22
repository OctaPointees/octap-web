import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WAITING_REFRESH_MS } from '@octap/shared/evidence';
import type { MemberPortalActivity, MemberPortalFileDisputeInput } from '@octap/internal-sdk';
import { usePortalSession } from '@/app/portal/session';
import { PortalError, portalService } from '@/services/portal.service';

/** Runs a portal call with the session's token; a refused session signs the customer out. */
function useCall() {
  const { session, expire } = usePortalSession();
  const token = session?.token ?? '';
  return {
    token,
    enabled: !!session,
    call: async <T>(work: (token: string) => Promise<T>) => {
      try {
        return await work(token);
      } catch (error) {
        if (error instanceof PortalError && error.problem === 'signed-out') expire();
        throw error;
      }
    },
  };
}

const recording = (lines: MemberPortalActivity[] | undefined) =>
  !!lines?.some((line) => line.ledger?.status === 'PENDING');

export function useProfile() {
  const { token, enabled, call } = useCall();
  return useQuery({
    queryKey: ['portal', token, 'profile'],
    queryFn: () => call(portalService.profile),
    enabled,
  });
}

/** Points still on their way ask again until they land. */
export function usePrograms() {
  const { token, enabled, call } = useCall();
  return useQuery({
    queryKey: ['portal', token, 'programs'],
    queryFn: () => call(portalService.programs),
    enabled,
    refetchInterval: (query) =>
      query.state.data?.programs.some((program) => program.pointsOnTheWay > 0)
        ? WAITING_REFRESH_MS
        : false,
  });
}

export function useVouchers() {
  const { token, enabled, call } = useCall();
  return useQuery({
    queryKey: ['portal', token, 'vouchers'],
    queryFn: () => call(portalService.vouchers),
    enabled,
  });
}

/** One shop's history, newest first, a page at a time. Recording lines ask again until settled. */
export function useActivity(membershipId: string) {
  const { token, enabled, call } = useCall();
  return useInfiniteQuery({
    queryKey: ['portal', token, 'activity', membershipId],
    queryFn: ({ pageParam }) =>
      call((t) => portalService.activity(t, membershipId, pageParam ?? undefined)),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
    refetchInterval: (query) =>
      recording(query.state.data?.pages.flatMap((page) => page.items)) ? WAITING_REFRESH_MS : false,
  });
}

export function useStopSharingPhone() {
  const { call } = useCall();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      call((token) => portalService.stopSharingPhone(token, membershipId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['portal'] }),
  });
}

/** The customer's reports at one shop, newest first. No email goes out: this page is where they check. */
export function useDisputes(membershipId: string) {
  const { token, enabled, call } = useCall();
  return useQuery({
    queryKey: ['portal', token, 'disputes', membershipId],
    queryFn: () => call((t) => portalService.disputes(t, membershipId)),
    enabled,
  });
}

/** The record behind one report, read when the customer opens it. */
export function useDisputeEvidence(membershipId: string, disputeId: string, open: boolean) {
  const { token, enabled, call } = useCall();
  return useQuery({
    queryKey: ['portal', token, 'disputes', membershipId, disputeId, 'evidence'],
    queryFn: () => call((t) => portalService.disputeEvidence(t, membershipId, disputeId)),
    enabled: enabled && open,
  });
}

export function useFileDispute(membershipId: string) {
  const { token, call } = useCall();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: MemberPortalFileDisputeInput) =>
      call((t) => portalService.fileDispute(t, membershipId, body)),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['portal', token, 'disputes', membershipId] }),
  });
}

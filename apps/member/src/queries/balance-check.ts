import { useQuery } from '@tanstack/react-query';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { balanceOnChain } from '@/services/chain-check.service';
import { RECHECK_AFTER_MS } from './chain-check';

/** What the balance's status line says, in wording.md's states. */
export type BalanceCheck = 'verifying' | 'verified' | 'not-verified' | 'cant-verify';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The balance's own check, run by itself when the shop's page opens: the customer's browser reads
 * the public record (never OctaP) and compares it with the points shown as recorded. A first
 * difference is usually a purchase the record hasn't caught up with, so it reads once more after a
 * short wait before saying "Not verified". One result per balance for the whole visit: opening the
 * page again, or another tab, doesn't read the record again.
 */
export function useBalanceCheck(program: MemberPortalProgram): BalanceCheck | null {
  const accountId = program.chain.creditAccountId;
  const query = useQuery({
    queryKey: ['balance-check', program.chain.network, accountId, program.points],
    enabled: !!accountId,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<Exclude<BalanceCheck, 'verifying'>> => {
      const chain = { ...program.chain, creditAccountId: accountId! };
      try {
        if ((await balanceOnChain(chain)) === program.points) return 'verified';
        await wait(RECHECK_AFTER_MS);
        return (await balanceOnChain(chain)) === program.points ? 'verified' : 'not-verified';
      } catch {
        return 'cant-verify';
      }
    },
  });
  // No account on the record yet: nothing to check, so nothing to say.
  if (!accountId) return null;
  return query.data ?? 'verifying';
}

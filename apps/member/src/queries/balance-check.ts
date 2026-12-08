import { useEffect, useRef, useState } from 'react';
import type { MemberPortalProgram } from '@octap/internal-sdk';
import { balanceOnChain } from '@/services/chain-check.service';
import { RECHECK_AFTER_MS } from './chain-check';

export type BalanceCheck =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'rechecking' }
  | { state: 'matches'; at: Date }
  | { state: 'mismatch' }
  | { state: 'unavailable' };

/**
 * "Double-check this balance": the customer's browser reads the public record itself and compares
 * it with the points OctaP shows as recorded (never the ones still on their way). A first
 * difference is usually a purchase the record hasn't caught up with, so it asks once more after a
 * short wait before saying they differ.
 */
export function useBalanceCheck(program: MemberPortalProgram) {
  const [check, setCheck] = useState<BalanceCheck>({ state: 'idle' });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const accountId = program.chain.creditAccountId;

  async function attempt(retry: boolean) {
    if (!accountId) return;
    try {
      const onChain = await balanceOnChain({ ...program.chain, creditAccountId: accountId });
      if (onChain === program.points) setCheck({ state: 'matches', at: new Date() });
      else if (retry) {
        setCheck({ state: 'rechecking' });
        timer.current = setTimeout(() => void attempt(false), RECHECK_AFTER_MS);
      } else setCheck({ state: 'mismatch' });
    } catch {
      setCheck({ state: 'unavailable' });
    }
  }

  return {
    check,
    /** Null when the customer has no account on the record yet: nothing to check. */
    run: accountId
      ? () => {
          if (timer.current) clearTimeout(timer.current);
          setCheck({ state: 'checking' });
          void attempt(true);
        }
      : null,
  };
}

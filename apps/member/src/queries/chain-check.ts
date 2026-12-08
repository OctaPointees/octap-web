import { useEffect, useRef, useState } from 'react';
import { checkReceiptOnChain, type CheckLine } from '@/services/chain-check.service';
import type { Receipt } from '@/services/receipts.service';

/** A first disagreement is usually a step the public record hasn't caught up with yet. */
export const RECHECK_AFTER_MS = 20_000;

export type ChainCheck =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'rechecking'; lines: CheckLine[] }
  | { state: 'matches'; lines: CheckLine[]; at: Date }
  | { state: 'mismatch'; lines: CheckLine[] }
  | { state: 'unavailable' };

/**
 * "Double-check": reads the public record from the browser. A mismatch is checked once more after
 * a short wait before it is reported; an unreachable record is said plainly and nothing else on
 * the page changes.
 */
export function useChainCheck(receipt: Receipt) {
  const [check, setCheck] = useState<ChainCheck>({ state: 'idle' });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function attempt(retry: boolean) {
    try {
      const lines = await checkReceiptOnChain(receipt);
      if (lines.every((line) => line.ok)) setCheck({ state: 'matches', lines, at: new Date() });
      else if (retry) {
        setCheck({ state: 'rechecking', lines });
        timer.current = setTimeout(() => void attempt(false), RECHECK_AFTER_MS);
      } else setCheck({ state: 'mismatch', lines });
    } catch {
      setCheck({ state: 'unavailable' });
    }
  }

  return {
    check,
    run: () => {
      if (timer.current) clearTimeout(timer.current);
      setCheck({ state: 'checking' });
      void attempt(true);
    },
  };
}

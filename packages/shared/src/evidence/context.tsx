import { createContext, useContext, type ReactNode } from 'react';
import type { LedgerNetwork } from './model';

const NetworkContext = createContext<LedgerNetwork | null>(null);

/**
 * Which Sui network this deployment is on, for the explorer links. Core doesn't report it, so each
 * portal sets it once from its build settings (`VITE_SUI_NETWORK`). Unset, no explorer link is
 * offered rather than a wrong one.
 */
export function EvidenceProvider({
  network,
  children,
}: {
  network: LedgerNetwork | null;
  children: ReactNode;
}) {
  return <NetworkContext.Provider value={network}>{children}</NetworkContext.Provider>;
}

export const useLedgerNetwork = () => useContext(NetworkContext);

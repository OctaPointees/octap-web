import { useState } from 'react';
import { useOrganization } from '@/app/organization/hooks/useOrganization';

const hiddenKey = (organizationId: string) => `octap.business.getStarted.hidden.${organizationId}`;

function readHidden(organizationId: string) {
  try {
    return localStorage.getItem(hiddenKey(organizationId)) === '1';
  } catch {
    return false;
  }
}

/**
 * Whether the Get started strip is hidden, per organization in this browser. Its × hides it, and
 * Arrange lists it with the hidden parts to bring it back.
 */
export function useGetStartedHidden() {
  const { organizationId } = useOrganization();
  // Read on each render, so switching organizations reads that one's choice; saving re-renders.
  const [, rerender] = useState(0);
  const hidden = readHidden(organizationId);
  const save = (next: boolean) => {
    try {
      if (next) localStorage.setItem(hiddenKey(organizationId), '1');
      else localStorage.removeItem(hiddenKey(organizationId));
    } catch {
      /* Storage can be unavailable: nothing to keep. */
    }
    rerender((count) => count + 1);
  };
  return { hidden, hide: () => save(true), show: () => save(false) };
}

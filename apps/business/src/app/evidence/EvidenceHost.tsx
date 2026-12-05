import { useExitValue } from '@octap/shared/components';
import {
  EvidencePanel,
  formatEvidenceRef,
  parseEvidenceRef,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { useEvidence } from './useEvidence';

/**
 * The organization's one evidence view, opened by `?evidence=` on any page: a marker, a
 * notification and a pasted link all land here. It keeps the last ref while it closes, so the
 * panel slides away with its content instead of a spinner.
 */
export function EvidenceHost() {
  const { ref, close } = useEvidenceLink();
  // Kept as text, which compares by value: the ref is a new object on every render.
  const shown = parseEvidenceRef(useExitValue(ref && formatEvidenceRef(ref)));
  const query = useEvidence(shown);
  return (
    <EvidencePanel
      open={!!ref}
      onOpenChange={(open) => !open && close()}
      evidence={query.data}
      loading={query.isPending && !!shown}
      error={query.error}
      onRetry={() => void query.refetch()}
    />
  );
}

import { useSearchParams } from 'react-router';
import { EVIDENCE_PARAM, formatEvidenceRef, parseEvidenceRef, type EvidenceRef } from './ref';

/**
 * The evidence the page's link has open, and how to open or close it. Opening adds to the history,
 * so Back closes the view; the rest of the link (filters, an open panel) stays as it was.
 */
export function useEvidenceLink() {
  const [params, setParams] = useSearchParams();
  const ref = parseEvidenceRef(params.get(EVIDENCE_PARAM));
  const open = (next: EvidenceRef) =>
    setParams((current) => {
      current.set(EVIDENCE_PARAM, formatEvidenceRef(next));
      return current;
    });
  const close = () =>
    setParams(
      (current) => {
        current.delete(EVIDENCE_PARAM);
        return current;
      },
      { replace: true },
    );
  return { ref, open, close };
}

/** A link's search that opens this evidence, for notifications and other pages. */
export const evidenceSearch = (ref: EvidenceRef) =>
  `?${new URLSearchParams({ [EVIDENCE_PARAM]: formatEvidenceRef(ref) })}`;

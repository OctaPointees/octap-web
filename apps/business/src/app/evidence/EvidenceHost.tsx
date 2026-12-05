import { Link, useLocation } from 'react-router';
import { useExitValue } from '@octap/shared/components';
import {
  EvidencePanel,
  formatEvidenceRef,
  parseEvidenceRef,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberPath, programSettingsPath, voucherPath } from '@/app/organization/utils';
import { useEvidence, type EvidenceRelated } from './useEvidence';

/** The pages of the records the evidence is about. */
function relatedLinks(slug: string, related: EvidenceRelated) {
  return [
    related.memberId && { label: 'Open the member', to: memberPath(slug, related.memberId) },
    related.voucherId && { label: 'Open the voucher', to: voucherPath(slug, related.voucherId) },
    related.program && { label: 'Open the loyalty program', to: programSettingsPath(slug) },
  ].filter((link): link is { label: string; to: string } => !!link);
}

/**
 * The organization's one evidence view, opened by `?evidence=` on any page: a marker, a
 * notification and a pasted link all land here. It keeps the last ref while it closes, so the
 * panel slides away with its content instead of a spinner. It links to the records the evidence is
 * about, except one whose page is already open underneath.
 */
export function EvidenceHost() {
  const { ref, close } = useEvidenceLink();
  const { slug } = useOrganization();
  const { pathname } = useLocation();
  // Kept as text, which compares by value: the ref is a new object on every render.
  const shown = parseEvidenceRef(useExitValue(ref && formatEvidenceRef(ref)));
  const query = useEvidence(shown);
  const links = query.data
    ? relatedLinks(slug, query.data.related).filter(
        (link) => new URL(link.to, window.location.origin).pathname !== pathname,
      )
    : [];
  return (
    <EvidencePanel
      open={!!ref}
      onOpenChange={(open) => !open && close()}
      evidence={query.data?.evidence}
      loading={query.isPending && !!shown}
      error={query.error}
      onRetry={() => void query.refetch()}
      actions={
        links.length > 0 &&
        links.map((link) => (
          <Link key={link.to} to={link.to} className="btn btn-sm">
            {link.label}
          </Link>
        ))
      }
    />
  );
}

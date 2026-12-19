import { Link, useLocation } from 'react-router';
import { useExitValue } from '@octap/shared/components';
import {
  EvidencePanel,
  formatEvidenceRef,
  parseEvidenceRef,
  useEvidenceLink,
} from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import {
  memberPath,
  programSettingsPath,
  sealedDayPath,
  voucherPath,
} from '@/app/organization/utils';
import { TransactionProof } from './TransactionProof';
import { useEvidence, type EvidenceRelated } from './useEvidence';
import { useCameFrom } from '@/app/workspace/cameFrom';
import { t } from '@octap/shared/i18n';

/**
 * The pages of the records the evidence is about. A confirmed transaction also links to the sealed
 * day that holds it, for the Owner only: the Audit page is theirs.
 */
function relatedLinks(slug: string, related: EvidenceRelated, owner: boolean) {
  return [
    related.memberId && {
      label: t('evidence.evidenceHost.openTheMember'),
      to: memberPath(slug, related.memberId),
    },
    related.voucherId && {
      label: t('evidence.evidenceHost.openTheVoucher'),
      to: voucherPath(slug, related.voucherId),
    },
    related.program && {
      label: t('evidence.evidenceHost.openTheLoyaltyProgram'),
      to: programSettingsPath(slug),
    },
    owner &&
      related.confirmedAt && {
        label: t('evidence.evidenceHost.openItsSealedDay'),
        to: sealedDayPath(slug, related.confirmedAt),
      },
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
  const { slug, owner } = useOrganization();
  const { pathname } = useLocation();
  // A page opened from here comes back to it, the evidence still open.
  const cameFrom = useCameFrom();
  // Kept as text, which compares by value: the ref is a new object on every render.
  const shown = parseEvidenceRef(useExitValue(ref && formatEvidenceRef(ref)));
  const query = useEvidence(shown);
  const links = query.data
    ? relatedLinks(slug, query.data.related, owner).filter(
        (link) => new URL(link.to, window.location.origin).pathname !== pathname,
      )
    : [];
  // A transaction tells its proof step by step, with the call, the record and the webhooks.
  if (shown?.kind === 'transaction')
    return (
      <TransactionProof
        open={!!ref}
        onOpenChange={(open) => !open && close()}
        transactionId={shown.transactionId}
        evidence={query.data?.evidence}
        loading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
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
          <Link key={link.to} to={link.to} state={cameFrom} className="btn btn-sm">
            {link.label}
          </Link>
        ))
      }
    />
  );
}

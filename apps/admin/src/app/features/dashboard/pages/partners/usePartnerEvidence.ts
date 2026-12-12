import { useQuery } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import {
  budgetEvidence,
  formatEvidenceRef,
  programEvidence,
  refreshWhileWaiting,
  topUpEvidence,
  type Evidence,
  type EvidenceRef,
} from '@octap/shared/evidence';
import { t } from '@octap/shared/i18n';

/**
 * A partner's ledger evidence, as a platform admin reads it (OCT-328): its program rules, its
 * budget and its top-ups. The admin console has no live updates, so a view that waits for the
 * ledger reads it again until it settles.
 */
export function usePartnerEvidence(
  organizationId: string,
  ref: EvidenceRef | null,
  storeName?: string,
) {
  const { api } = useAuth();
  const context = { storeName };

  const read = async (ref: EvidenceRef): Promise<Evidence | null> => {
    switch (ref.kind) {
      case 'program':
        return programEvidence(await unwrap(api.platform.program({ organizationId })), context);
      case 'budget':
        return budgetEvidence(
          await unwrap(api.platform.readIssuanceBudget({ organizationId })),
          context,
        );
      case 'topUp': {
        const budget = await unwrap(api.platform.readIssuanceBudget({ organizationId }));
        const topUp = budget.recentTopUps.find((item) => item.operationId === ref.topUpId);
        if (!topUp) throw new Error(t('partners.usePartnerEvidence.thisTopUpIsNotAmong'));
        return topUpEvidence(topUp, context);
      }
      default:
        // Members' points and vouchers stay with their organization: the platform doesn't read them.
        return null;
    }
  };

  return useQuery({
    queryKey: ['partners', 'evidence', organizationId, ref ? formatEvidenceRef(ref) : null],
    queryFn: () => read(ref!),
    enabled: !!ref,
    refetchInterval: refreshWhileWaiting,
  });
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { unwrap, useAuth } from '@octap/shared/authentication';
import {
  balanceEvidence,
  budgetEvidence,
  formatEvidenceRef,
  programEvidence,
  refreshWhileWaiting,
  topUpEvidence,
  transactionEvidence,
  voucherOwnershipEvidence,
  voucherTermsEvidence,
  type Evidence,
  type EvidenceRef,
} from '@octap/shared/evidence';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { memberKeys } from '@/app/members/hooks/useMembers';
import { rewardKeys } from '@/app/rewards/hooks/useRewards';
import { describeBenefit, describeValidity } from '@/app/rewards/domain/describe';
import { fromReward } from '@/app/rewards/domain/draft';
import { fmtDate } from '@/utils/format';
import type { VoucherOwnershipDto } from '@octap/internal-sdk';
import { maskPhone } from '@octap/shared/utils';
import { t } from '@octap/shared/i18n';
import { countOf } from '@/utils/count';

/** A member's voucher as the member sees it: what it gives, and until when it can be used. */
function ownershipFace(ownership: VoucherOwnershipDto | undefined) {
  if (!ownership?.voucher) return undefined;
  return {
    benefit: describeBenefit(fromReward(ownership.voucher)),
    validity: ownership.expiresAt
      ? t('evidence.useEvidence.useByExpiresat', {
          expiresAt: fmtDate(ownership.expiresAt),
        })
      : t('evidence.useEvidence.noEndDate'),
    code: ownership.voucher.code,
  };
}

/** Query keys for evidence views. Live updates about points, vouchers and the program mark them stale. */
export const evidenceKeys = {
  all: (organizationId: string) => ['console', 'organization', organizationId, 'evidence'] as const,
  of: (organizationId: string, ref: EvidenceRef) =>
    [...evidenceKeys.all(organizationId), formatEvidenceRef(ref)] as const,
};

/** The records the evidence is about, for the view's "Open …" links. */
export interface EvidenceRelated {
  memberId?: string;
  voucherId?: string;
  program?: boolean;
  /** When the ledger confirmed a transaction: the sealed day that holds it. */
  confirmedAt?: string;
}

/** An evidence view's content: null evidence when nothing about it goes to the ledger. */
export interface EvidenceRead {
  evidence: Evidence | null;
  related: EvidenceRelated;
}

/**
 * The evidence a ref names, ready to show: the ledger record from Core with the business words
 * around it (the member's name, the voucher's terms). The words come from what the portal has
 * already loaded where it can. While anything waits for the ledger it reads again by itself.
 */
export function useEvidence(ref: EvidenceRef | null, { enabled = true } = {}) {
  const { api } = useAuth();
  const { organizationId, organization } = useOrganization();
  const storeName = organization.name;
  const cache = useQueryClient();

  const memberName = async (memberId: string) => {
    try {
      const member = await cache.ensureQueryData({
        queryKey: memberKeys.detail(organizationId, memberId),
        queryFn: () => unwrap(api.console.detailMembers({ organizationId, memberId })),
      });
      return member.displayName ?? member.email ?? maskPhone(member.phoneNumber);
    } catch {
      // The name is only context: the evidence stands without it.
      return null;
    }
  };

  const read = async (ref: EvidenceRef): Promise<EvidenceRead> => {
    switch (ref.kind) {
      case 'transaction': {
        const tx = await unwrap(
          api.console.transaction({ organizationId, transactionId: ref.transactionId }),
        );
        return {
          evidence: transactionEvidence(tx, {
            memberName: await memberName(tx.organizationEndUserId),
            storeName,
          }),
          related: {
            memberId: tx.organizationEndUserId,
            ...(tx.confirmedAt ? { confirmedAt: tx.confirmedAt } : {}),
          },
        };
      }
      case 'balance': {
        const [check, name] = await Promise.all([
          unwrap(api.console.reconciliation({ organizationId, memberId: ref.memberId })),
          memberName(ref.memberId),
        ]);
        return {
          evidence: balanceEvidence(check, { memberName: name, storeName }),
          related: { memberId: ref.memberId },
        };
      }
      case 'voucher': {
        const [ledger, rewards] = await Promise.all([
          unwrap(api.console.voucherTerms({ organizationId, voucherId: ref.voucherId })),
          cache.ensureQueryData({
            queryKey: rewardKeys.list(organizationId),
            queryFn: () => unwrap(api.console.listRewards({ organizationId })),
          }),
        ]);
        const reward = rewards.find((item) => item.id === ref.voucherId);
        if (!reward) throw new Error(t('evidence.useEvidence.thisVoucherWasNotFound'));
        const draft = fromReward(reward);
        const face = {
          benefit: describeBenefit(draft),
          price: reward.pointsCost ? countOf(reward.pointsCost, 'point') : t('common.offer.free'),
          validity: describeValidity(draft),
          code: reward.code,
        };
        const evidence = voucherTermsEvidence(
          ledger,
          {
            title: reward.title,
            terms: [
              { label: t('evidence.useEvidence.benefit'), value: face.benefit },
              { label: t('evidence.useEvidence.costs'), value: face.price },
              { label: t('evidence.useEvidence.valid'), value: face.validity },
              { label: t('evidence.useEvidence.code'), value: reward.code },
            ],
            face,
          },
          { storeName },
        );
        return { evidence, related: { voucherId: reward.id } };
      }
      case 'memberVoucher': {
        const { memberId, voucherOwnershipId } = ref;
        const [ledger, owned, name] = await Promise.all([
          unwrap(api.console.voucherOwnership({ organizationId, memberId, voucherOwnershipId })),
          cache.ensureQueryData({
            queryKey: memberKeys.vouchers(organizationId, memberId),
            queryFn: () => unwrap(api.console.vouchers({ organizationId, memberId })),
          }),
          memberName(memberId),
        ]);
        const ownership = owned.find((item) => item.id === voucherOwnershipId);
        // What this copy cost, not the voucher's price: a gift or a reissue of an exchange voucher
        // is free. Only the copies list says it, so read this copy by its serial.
        // A failed lookup only loses that detail, never the evidence.
        const copy = ownership
          ? await unwrap(
              api.console.copies({
                organizationId,
                id: ledger.voucherId,
                serial: ownership.serialCode,
                limit: 1,
              }),
            ).then(
              (page) => page.items.find((item) => item.id === voucherOwnershipId),
              () => undefined,
            )
          : undefined;
        return {
          evidence: voucherOwnershipEvidence(
            ledger,
            {
              voucherTitle: ownership?.voucher?.title ?? 'Voucher',
              serialCode: ownership?.serialCode ?? '',
              memberName: name,
              pointsCost: copy ? copy.pointsPaid : (ownership?.voucher?.pointsCost ?? null),
              face: ownershipFace(ownership),
            },
            { storeName },
          ),
          related: { memberId, voucherId: ledger.voucherId },
        };
      }
      case 'program':
        return {
          evidence: programEvidence(await unwrap(api.console.program({ organizationId })), {
            storeName,
          }),
          related: { program: true },
        };
      case 'budget':
        return {
          evidence: budgetEvidence(
            await unwrap(api.console.readIssuanceBudget({ organizationId })),
            { storeName },
          ),
          related: { program: true },
        };
      case 'topUp': {
        const budget = await unwrap(api.console.readIssuanceBudget({ organizationId }));
        const topUp = budget.recentTopUps.find((item) => item.operationId === ref.topUpId);
        if (!topUp) throw new Error(t('evidence.useEvidence.thisTopUpIsNotAmong'));
        return { evidence: topUpEvidence(topUp, { storeName }), related: { program: true } };
      }
    }
  };

  return useQuery({
    queryKey: ref ? evidenceKeys.of(organizationId, ref) : evidenceKeys.all(organizationId),
    queryFn: () => read(ref!),
    enabled: enabled && !!ref,
    refetchInterval: (query) =>
      refreshWhileWaiting({ state: { data: query.state.data?.evidence } }),
  });
}

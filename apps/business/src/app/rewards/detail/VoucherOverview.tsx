import { Copy, LockSimple, PencilSimple, SlidersHorizontal } from 'phosphor-react';
import { VoucherTicket } from '@octap/shared/evidence';
import { Button } from '@octap/shared/components';
import { describeRefundRules } from '@/app/settings/domain/refundPolicy';
import { fmtNumber, fmtVnd } from '@/utils/format';
import type { RewardIntent } from '../components/intents';
import { SummaryRow } from '../components/RewardDialogs';
import {
  describeBenefit,
  describeClaimDates,
  describeOffer,
  describeSupply,
  describeValidity,
  ticketPrice,
} from '../domain/describe';
import { fromReward, type Reward } from '../domain/draft';
import { isLocked, type RewardPermissions } from '../domain/stage';
import { t } from '@octap/shared/i18n';

/**
 * The voucher as members see it, the terms the ledger holds and what can still change.
 */
export function VoucherOverview({
  reward,
  permissions,
  onIntent,
}: {
  reward: Reward;
  permissions: RewardPermissions;
  onIntent: (intent: RewardIntent, reward: Reward) => void;
}) {
  const draft = fromReward(reward);
  const locked = isLocked(reward);
  const policy = reward.refundPolicy;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <VoucherTicket
          voucher={{
            title: reward.title,
            benefit: describeBenefit(draft),
            validity: describeValidity(draft),
            price: ticketPrice(draft),
            code: reward.code,
          }}
        />
        <section className="rounded-box border border-base-300 bg-base-100 p-4 text-sm">
          <h2 className="mb-1 flex items-center gap-2 font-semibold">
            <SlidersHorizontal size={16} className="text-success" aria-hidden />{' '}
            {t('rewards.voucherOverview.stockAndLimits')}
          </h2>
          <p className="mb-2 text-xs opacity-60">
            {reward.status === 'REVOKED'
              ? t('rewards.voucherOverview.revokedNoLongerChange')
              : t('rewards.voucherOverview.theseCanChangeWhileItRuns')}
          </p>
          <dl>
            <SummaryRow label={t('rewards.voucherOverview.stock')}>
              {describeSupply(reward)}
            </SummaryRow>
            <SummaryRow label={t('rewards.voucherOverview.perMember')}>
              {reward.perMemberLimit == null
                ? t('rewards.voucherOverview.noLimit')
                : t('rewards.voucherOverview.upToPermemberlimit', {
                    perMemberLimit: fmtNumber(reward.perMemberLimit),
                  })}
            </SummaryRow>
          </dl>
          {permissions.availability && (
            <Button
              className="btn-outline btn-sm mt-2"
              icon={PencilSimple}
              onClick={() => onIntent('availability', reward)}
            >
              {t('rewards.voucherOverview.editStockAndLimits')}
            </Button>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-4">
        <section className="rounded-box border border-base-300 bg-base-100 p-4 text-sm">
          <h2 className="mb-1 flex items-center gap-2 font-semibold">
            <LockSimple size={16} weight="fill" className="text-warning" aria-hidden />
            {locked
              ? t('rewards.voucherOverview.locked')
              : t('rewards.voucherOverview.lockedOnceLive')}
          </h2>
          <p className="mb-2 text-xs opacity-60">
            {locked
              ? t('rewards.voucherOverview.membersWerePromisedTheseTermsSo')
              : t('rewards.voucherOverview.cantChangeAfterItGoesLive')}
          </p>
          <dl>
            <SummaryRow label={t('rewards.voucherOverview.offer')}>
              {describeOffer(draft)}
            </SummaryRow>
            {draft.minOrderVnd && (
              <SummaryRow label={t('rewards.voucherOverview.minimumOrder')}>
                {fmtVnd(Number(draft.minOrderVnd))}
              </SummaryRow>
            )}
            {draft.appliesTo && (
              <SummaryRow label={t('rewards.voucherOverview.appliesTo')}>
                {draft.appliesTo}
              </SummaryRow>
            )}
            {draft.description && (
              <SummaryRow label={t('rewards.voucherOverview.description')}>
                {draft.description}
              </SummaryRow>
            )}
            <SummaryRow label={t('rewards.voucherOverview.claims')}>
              {describeClaimDates(draft)}
            </SummaryRow>
            <SummaryRow label={t('rewards.voucherOverview.validity')}>
              {describeValidity(draft)}
            </SummaryRow>
            {policy &&
              describeRefundRules(policy).map((row) => (
                <SummaryRow key={row.label} label={row.label}>
                  {row.value}
                </SummaryRow>
              ))}
          </dl>
          {permissions.duplicate && (
            <Button
              className="btn-ghost btn-sm mt-2"
              icon={Copy}
              onClick={() => onIntent('duplicate', reward)}
            >
              {t('rewards.voucherOverview.duplicateAsANewVoucher')}
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}

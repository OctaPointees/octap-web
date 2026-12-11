import { Code, Copy, LockSimple, PencilSimple, SlidersHorizontal } from 'phosphor-react';
import { VoucherTicket } from '@octap/shared/evidence';
import { Button } from '@octap/shared/components';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { CodeBlock } from '@/components/assistant/CodeBlock';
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
import { catalogSnippet, claimSnippet, grantSnippet, redeemedSnippet } from '../domain/snippets';
import { t } from '@octap/shared/i18n';

const DOCS = 'https://docs.octap.biz/reference/node/vouchers/';

/**
 * The voucher as members see it, the terms the ledger holds, what can still change, and how the
 * merchant's app uses it.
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
  const { owner } = useOrganization();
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
            {t('rewards.voucherOverview.theseCanChangeWhileItRuns')}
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

        {/* Code is for the business's developer: closed for the Owner unless they open it. */}
        <details
          className="collapse-arrow collapse rounded-box border border-base-300 bg-base-100"
          open={!owner}
        >
          <summary className="collapse-title flex items-center gap-2 text-sm font-semibold">
            <Code size={16} aria-hidden /> {t('rewards.voucherOverview.forDevelopers')}
          </summary>
          <div className="collapse-content flex flex-col gap-2 text-sm">
            <p className="opacity-70">
              {t('rewards.voucherOverview.yourDeveloperConnectsThisVoucherTo')}
            </p>
            <CodeBlock language="ts" code={catalogSnippet()} />
            <p className="opacity-70">
              {draft.useCase === 'gift'
                ? t('rewards.voucherOverview.giveItToAMemberFrom')
                : draft.useCase === 'exchange'
                  ? t('rewards.voucherOverview.aMemberExchangesPointsForIt')
                  : t('rewards.voucherOverview.aMemberClaimsItWhileStock')}
            </p>
            <CodeBlock
              language="ts"
              code={draft.useCase === 'gift' ? grantSnippet(reward.id) : claimSnippet(reward.id)}
            />
            <p className="opacity-70">{t('rewards.voucherOverview.hearWhenAMemberUsesIt')}</p>
            <CodeBlock language="ts" code={redeemedSnippet()} />
            <a href={DOCS} target="_blank" rel="noreferrer" className="link link-primary text-xs">
              {t('rewards.voucherOverview.voucherReference')}
            </a>
          </div>
        </details>
      </div>
    </div>
  );
}

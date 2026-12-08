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
            <SlidersHorizontal size={16} className="text-success" aria-hidden /> Stock and limits
          </h2>
          <p className="mb-2 text-xs opacity-60">These can change while it runs.</p>
          <dl>
            <SummaryRow label="Stock">{describeSupply(reward)}</SummaryRow>
            <SummaryRow label="Per member">
              {reward.perMemberLimit == null
                ? 'No limit'
                : `Up to ${fmtNumber(reward.perMemberLimit)}`}
            </SummaryRow>
          </dl>
          {permissions.availability && (
            <Button
              className="btn-outline btn-sm mt-2"
              icon={PencilSimple}
              onClick={() => onIntent('availability', reward)}
            >
              Edit stock and limits
            </Button>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-4">
        <section className="rounded-box border border-base-300 bg-base-100 p-4 text-sm">
          <h2 className="mb-1 flex items-center gap-2 font-semibold">
            <LockSimple size={16} weight="fill" className="text-warning" aria-hidden />
            {locked ? 'Locked on the ledger' : 'Locked once published'}
          </h2>
          <p className="mb-2 text-xs opacity-60">
            {locked
              ? 'Members were promised these terms, so they can never change. For different terms, duplicate it as a new voucher.'
              : 'Once it goes live, these terms are written to the ledger and can never change.'}
          </p>
          <dl>
            <SummaryRow label="Offer">{describeOffer(draft)}</SummaryRow>
            {draft.minOrderVnd && (
              <SummaryRow label="Minimum order">{fmtVnd(Number(draft.minOrderVnd))}</SummaryRow>
            )}
            {draft.appliesTo && <SummaryRow label="Applies to">{draft.appliesTo}</SummaryRow>}
            {draft.description && <SummaryRow label="Description">{draft.description}</SummaryRow>}
            <SummaryRow label="Claims">{describeClaimDates(draft)}</SummaryRow>
            <SummaryRow label="Validity">{describeValidity(draft)}</SummaryRow>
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
              Duplicate as a new voucher
            </Button>
          )}
        </section>

        {/* Code is for the business's developer: closed for the Owner unless they open it. */}
        <details
          className="collapse-arrow collapse rounded-box border border-base-300 bg-base-100"
          open={!owner}
        >
          <summary className="collapse-title flex items-center gap-2 text-sm font-semibold">
            <Code size={16} aria-hidden /> For developers
          </summary>
          <div className="collapse-content flex flex-col gap-2 text-sm">
            <p className="opacity-70">
              Your developer connects this voucher to your app. Show the live vouchers:
            </p>
            <CodeBlock language="ts" code={catalogSnippet()} />
            <p className="opacity-70">
              {draft.useCase === 'gift'
                ? 'Give it to a member from your server:'
                : draft.useCase === 'exchange'
                  ? 'A member exchanges points for it, then signs in your app:'
                  : 'A member claims it while stock lasts; OctaP issues it, with nothing to sign:'}
            </p>
            <CodeBlock
              language="ts"
              code={draft.useCase === 'gift' ? grantSnippet(reward.id) : claimSnippet(reward.id)}
            />
            <p className="opacity-70">Hear when a member uses it at your checkout:</p>
            <CodeBlock language="ts" code={redeemedSnippet()} />
            <a href={DOCS} target="_blank" rel="noreferrer" className="link link-primary text-xs">
              Voucher reference
            </a>
          </div>
        </details>
      </div>
    </div>
  );
}

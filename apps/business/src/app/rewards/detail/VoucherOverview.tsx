import { MetadataList } from '@/app/metadata/MetadataEditor';
import { rowsFrom, VOUCHER_HIDDEN_METADATA } from '@/app/metadata/metadata';
import type { ReactNode } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Copy, Info, LockSimple, PencilSimple, SlidersHorizontal } from 'phosphor-react';
import { VoucherTicket } from '@octap/shared/evidence';
import { Button } from '@octap/shared/components';
import { CopyButton } from '@/components/shared/Controls';
import { describeRefundRules } from '@/app/settings/domain/refundPolicy';
import { fmtNumber, fmtVnd } from '@/utils/format';
import type { RewardIntent } from '../components/intents';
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

/** A small badge that explains itself on hover or keyboard focus. */
function BadgeWithTip({ children, tip }: { children: ReactNode; tip: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={<span />}
        tabIndex={0}
        className="badge badge-soft badge-sm badge-warning cursor-help gap-1 outline-none focus-visible:ring-2 focus-visible:ring-warning"
      >
        {children}
        <span className="sr-only">: {tip}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="max-w-64 rounded-field bg-neutral px-3 py-2 text-xs text-neutral-content shadow-lg">
            {tip}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** Terms that belong together, under a small heading when there is more than one group. */
function TermGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && (
        <h3 className="border-b border-base-300 bg-base-200/60 px-4 py-1.5 text-xs font-semibold tracking-wide uppercase opacity-70">
          {title}
        </h3>
      )}
      <dl className="divide-y divide-base-300">{children}</dl>
    </section>
  );
}

/** One term, edge to edge between lines: its name on the left, what it is on the right. */
function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-4 py-3">
      <dt className="shrink-0 opacity-60">{label}</dt>
      <dd className="min-w-0 text-right font-semibold break-words">{children}</dd>
    </div>
  );
}

/**
 * A panel of terms: its title, what it means and what can be done about them at the top, set off
 * by a line from the terms underneath.
 */
function TermsPanel({
  icon,
  title,
  badge,
  headerAction,
  note,
  children,
}: {
  icon: ReactNode;
  title: string;
  /** Sits after the title. */
  badge?: ReactNode;
  /** Sits at the far end of the header, beside the title and its note. */
  headerAction?: ReactNode;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 text-sm">
      <header className="flex items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="flex items-center gap-2 font-semibold">
              {icon}
              {title}
            </h2>
            {badge}
          </div>
          {note && <p className="mt-1 text-xs opacity-60">{note}</p>}
        </div>
        {headerAction}
      </header>
      <div className="divide-y divide-base-300">{children}</div>
    </section>
  );
}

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
        {/* A preview, so what it repeats from the terms reads as the member's copy of them. */}
        <div className="-mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-medium opacity-60">
            {t('rewards.voucherOverview.whatMembersSee')}
          </p>
          <CopyButton value={reward.code} label={t('rewards.voucherOverview.copyCode')} />
        </div>
        <VoucherTicket
          voucher={{
            title: reward.title,
            benefit: describeBenefit(draft),
            validity: describeValidity(draft),
            price: ticketPrice(draft),
            code: reward.code,
          }}
        />
        <TermsPanel
          icon={<SlidersHorizontal size={16} className="text-success" aria-hidden />}
          title={t('rewards.voucherOverview.stockAndLimits')}
          note={t('rewards.voucherOverview.theseCanChangeWhileItRuns')}
          headerAction={
            permissions.availability && (
              <Button
                className="btn-soft btn-primary btn-sm shrink-0"
                icon={PencilSimple}
                onClick={() => onIntent('availability', reward)}
              >
                {t('rewards.voucherOverview.editStockAndLimits')}
              </Button>
            )
          }
        >
          <TermGroup>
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
          </TermGroup>
        </TermsPanel>
      </div>

      <div className="flex flex-col gap-4">
        <TermsPanel
          icon={<Info size={16} weight="fill" className="text-info" aria-hidden />}
          title={t('rewards.voucherOverview.details')}
          badge={
            <BadgeWithTip
              tip={
                locked
                  ? t('rewards.voucherOverview.membersWerePromisedTheseTermsSo')
                  : t('rewards.voucherOverview.cantChangeAfterItGoesLive')
              }
            >
              <LockSimple size={12} weight="fill" aria-hidden />
              {locked
                ? t('rewards.voucherOverview.locked')
                : t('rewards.voucherOverview.lockedOnceLive')}
            </BadgeWithTip>
          }
          headerAction={
            permissions.duplicate && (
              <Button
                className="btn-soft btn-primary btn-sm shrink-0"
                icon={Copy}
                onClick={() => onIntent('duplicate', reward)}
              >
                {t('rewards.voucherOverview.duplicateAsANewVoucher')}
              </Button>
            )
          }
        >
          <TermGroup title={t('rewards.voucherOverview.theOffer')}>
            <SummaryRow label={t('rewards.voucherOverview.offer')}>
              {describeOffer(draft)}
            </SummaryRow>
            {draft.minOrderVnd && (
              <SummaryRow label={t('rewards.voucherOverview.minimumOrder')}>
                {fmtVnd(Number(draft.minOrderVnd))}
              </SummaryRow>
            )}
            {draft.description && (
              <SummaryRow label={t('rewards.voucherOverview.description')}>
                {draft.description}
              </SummaryRow>
            )}
          </TermGroup>
          <TermGroup title={t('rewards.voucherOverview.dates')}>
            <SummaryRow label={t('rewards.voucherOverview.claims')}>
              {describeClaimDates(draft)}
            </SummaryRow>
            <SummaryRow label={t('rewards.voucherOverview.validity')}>
              {describeValidity(draft)}
            </SummaryRow>
          </TermGroup>
          {policy && (
            <TermGroup title={t('rewards.voucherOverview.refunds')}>
              {describeRefundRules(policy).map((row) => (
                <SummaryRow key={row.label} label={row.label}>
                  {row.value}
                </SummaryRow>
              ))}
            </TermGroup>
          )}
        </TermsPanel>
        {/* Not part of the terms: the store's own labels, never on-chain. */}
        <MetadataList rows={rowsFrom(reward.metadata, VOUCHER_HIDDEN_METADATA)} />
      </div>
    </div>
  );
}

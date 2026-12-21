import {
  CalendarX,
  ChartLineUp,
  CheckCircle,
  Coins,
  HourglassMedium,
  Package,
  Stack,
  Ticket,
} from 'phosphor-react';
import { EmptyState, StatCard, UsageBar } from '@/components/shared/Display';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { voucherPath } from '@/app/organization/utils';
import { fmtNumber, fmtPercent } from '@/utils/format';
import { performanceOf } from '../domain/copies';
import type { Reward } from '../domain/draft';
import { t } from '@octap/shared/i18n';

/** Lifetime figures from the voucher's copy counts: how much was taken, used and paid for. */
export function VoucherPerformance({ reward }: { reward: Reward }) {
  const { slug } = useOrganization();
  const counts = reward.copyCounts;
  if (!counts)
    return (
      <EmptyState
        icon={ChartLineUp}
        title={t('rewards.voucherPerformance.noFiguresYet')}
        description={t('rewards.voucherPerformance.figuresForThisVoucherShowHere')}
      />
    );
  const figures = performanceOf(counts, reward.pointsCost);
  const stock = reward.totalSupply;

  return (
    <div className="flex flex-col gap-4">
      {/* Its icon sits large and faint in the corner, as on the figure cards below. */}
      <section className="relative overflow-hidden rounded-box border border-base-300 bg-base-100 p-4 pr-28 text-sm">
        <Package
          size={58}
          className="pointer-events-none absolute right-4 bottom-4 opacity-25"
          aria-hidden
        />
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">{t('rewards.voucherPerformance.stockTaken')}</h2>
          <span className="tabular-nums opacity-70">
            {fmtNumber(reward.claimedCount)}
            {stock == null
              ? t('rewards.voucherPerformance.takenNoStockLimit')
              : t('rewards.voucherPerformance.ofStockTaken', { n: fmtNumber(stock) })}
          </span>
        </div>
        {stock != null && (
          <UsageBar value={reward.claimedCount} max={stock} className="w-full h-2" />
        )}
        <p className="mt-2 text-xs opacity-60">
          {t('rewards.voucherPerformance.reissuedCopiesDontTakeStock')}
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={t('rewards.voucherPerformance.used')}
          tone="green"
          icon={CheckCircle}
          value={fmtNumber(figures.used)}
          hint={
            figures.useRate === null
              ? t('rewards.voucherPerformance.ofTheCopiesMembersReceived')
              : t('rewards.voucherPerformance.userateOfTheCopiesMembersReceived', {
                  useRate: fmtPercent(figures.useRate, 0),
                })
          }
        />
        <StatCard
          label={t('rewards.voucherPerformance.readyNotUsedYet')}
          tone="blue"
          icon={Ticket}
          value={fmtNumber(figures.held)}
          hint={t('rewards.voucherPerformance.membersCanStillUseThese')}
          to={`${voucherPath(slug, reward.id, 'copies')}&status=AVAILABLE`}
        />
        <StatCard
          label={t('rewards.voucherPerformance.expiringWithin7Days')}
          tone="amber"
          icon={HourglassMedium}
          value={fmtNumber(figures.expiringSoon)}
          hint={t('rewards.voucherPerformance.readyCopiesCloseToTheirUse')}
        />
        <StatCard
          label={t('rewards.voucherPerformance.pointsTakenIn')}
          tone="teal"
          icon={Coins}
          value={fmtNumber(figures.pointsTakenIn)}
          hint={
            reward.pointsCost > 0
              ? t('rewards.voucherPerformance.paidPaidCopiesPointscostPointsRefunds', {
                  paid: fmtNumber(counts.paid),
                  pointsCost: fmtNumber(reward.pointsCost),
                })
              : t('rewards.voucherPerformance.freeVoucher')
          }
        />
        <StatCard
          label={t('rewards.voucherPerformance.expiredUnused')}
          tone="slate"
          icon={CalendarX}
          value={fmtNumber(figures.expiredUnused)}
          hint={t('rewards.voucherPerformance.membersGotTheseButNeverUsed')}
        />
        <StatCard
          label={t('rewards.voucherPerformance.copiesIssued')}
          tone="violet"
          icon={Stack}
          value={fmtNumber(figures.issued)}
          hint={t('rewards.voucherPerformance.cancelledCancelledReservedPending', {
            cancelled: fmtNumber(counts.cancelled),
            reserved: fmtNumber(counts.reserved),
          })}
        />
      </div>
    </div>
  );
}

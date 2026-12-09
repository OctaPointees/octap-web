import { ChartLineUp } from 'phosphor-react';
import { EmptyState, StatCard, UsageBar } from '@/components/shared/Display';
import { fmtNumber, fmtPercent } from '@/utils/format';
import { performanceOf } from '../domain/copies';
import type { Reward } from '../domain/draft';

/** Lifetime figures from the voucher's copy counts: how much was taken, used and paid for. */
export function VoucherPerformance({ reward }: { reward: Reward }) {
  const counts = reward.copyCounts;
  if (!counts)
    return (
      <EmptyState
        icon={ChartLineUp}
        title="No figures yet"
        description="Figures appear once OctaP counts this voucher's copies."
      />
    );
  const figures = performanceOf(counts, reward.pointsCost);
  const stock = reward.totalSupply;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-box border border-base-300 bg-base-100 p-4 text-sm">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Stock taken</h2>
          <span className="tabular-nums opacity-70">
            {fmtNumber(reward.claimedCount)}
            {stock == null ? ' taken, no stock limit' : ` / ${fmtNumber(stock)} taken`}
          </span>
        </div>
        {stock != null && <UsageBar value={reward.claimedCount} max={stock} className="w-full" />}
        <p className="mt-2 text-xs opacity-60">
          Stock counts what was taken from it: a copy given back for a used one takes none.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Used"
          value={fmtNumber(figures.used)}
          hint={
            figures.useRate === null
              ? 'Of the copies members received'
              : `${fmtPercent(figures.useRate, 0)} of the copies members received`
          }
        />
        <StatCard label="Ready, not used yet" value={fmtNumber(figures.held)} />
        <StatCard
          label="Expiring within 7 days"
          value={fmtNumber(figures.expiringSoon)}
          hint="Ready copies close to their use-by date"
        />
        <StatCard
          label="Points taken in"
          value={fmtNumber(figures.pointsTakenIn)}
          hint={
            reward.pointsCost > 0
              ? `${fmtNumber(counts.paid)} paid copies × ${fmtNumber(reward.pointsCost)} points, refunds left out`
              : 'Free voucher'
          }
        />
        <StatCard
          label="Expired unused"
          value={fmtNumber(figures.expiredUnused)}
          hint="Members got these but never used them"
        />
        <StatCard
          label="Copies issued"
          value={fmtNumber(figures.issued)}
          hint={`${fmtNumber(counts.cancelled)} cancelled, ${fmtNumber(counts.reserved)} pending`}
        />
      </div>
    </div>
  );
}

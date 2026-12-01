import { fmtNumber } from '@/utils/format';
import type { Stat } from './readers';

/** A few headline figures. */
export function StatsBlock({ stats }: { stats: Stat[] }) {
  return (
    <div className="my-2 grid grid-cols-2 gap-2">
      {stats.map((stat, index) => (
        <div key={index} className="rounded-field bg-base-200 px-3 py-2">
          <p className="text-xs opacity-60">{stat.label}</p>
          <p className="text-xl font-bold tabular-nums">
            {typeof stat.value === 'number' ? fmtNumber(stat.value) : stat.value}
          </p>
          {stat.hint && <p className="text-xs opacity-60">{stat.hint}</p>}
        </div>
      ))}
    </div>
  );
}

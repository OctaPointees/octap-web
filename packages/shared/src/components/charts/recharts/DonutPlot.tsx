import { Cell, Pie, PieChart, Tooltip, type TooltipContentProps } from 'recharts';
import { ChartTooltip } from '../ChartTooltip';
import { t } from '../../../i18n';
import type { DonutChartProps, SharePoint } from '../types';

type DonutPlotProps = Pick<DonutChartProps, 'data' | 'label' | 'totalCaption'> & {
  formatValue: (value: number) => string;
};

const percent = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : '0%';

/**
 * The Recharts drawing behind DonutChart: a ring with the total in the hole. Loaded on demand, so
 * only pages with charts pay for it.
 */
export default function DonutPlot({ data, label, totalCaption, formatValue }: DonutPlotProps) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <div className="relative size-full">
      <PieChart responsive title={label} style={{ width: '100%', height: '100%' }}>
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius="68%"
          outerRadius="100%"
          paddingAngle={data.filter((slice) => slice.value).length > 1 ? 2 : 0}
          startAngle={90}
          endAngle={-270}
          stroke="none"
          isAnimationActive={false}
        >
          {data.map((slice) => (
            <Cell key={slice.label} fill={slice.color} />
          ))}
        </Pie>
        <Tooltip
          isAnimationActive={false}
          content={({ active, payload }: TooltipContentProps) => {
            const slice = payload?.[0]?.payload as SharePoint | undefined;
            if (!active || !slice) return null;
            return (
              <ChartTooltip
                title={t('components.donutPlot.percentOfTotal', {
                  percent: percent(slice.value, total),
                  total: formatValue(total),
                })}
                label={slice.label}
                value={formatValue(slice.value)}
              />
            );
          }}
        />
      </PieChart>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold tabular-nums">{formatValue(total)}</span>
        {totalCaption && <span className="text-xs opacity-60">{totalCaption}</span>}
      </div>
    </div>
  );
}

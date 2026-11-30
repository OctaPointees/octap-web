import { lazy } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatCount } from './theme';
import type { DonutChartProps } from './types';

const DonutPlot = lazy(() => import('./recharts/DonutPlot'));

/** How a whole splits into parts, such as points earned against points redeemed. */
export function DonutChart({
  data,
  label,
  totalCaption,
  formatValue = formatCount,
  ...state
}: DonutChartProps) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);
  return (
    <ChartFrame
      label={label}
      // No slices to draw when everything is zero: the frame shows its empty message instead.
      rows={
        total ? data.map((slice) => ({ name: slice.label, value: formatValue(slice.value) })) : []
      }
      {...state}
    >
      <DonutPlot data={data} label={label} totalCaption={totalCaption} formatValue={formatValue} />
    </ChartFrame>
  );
}

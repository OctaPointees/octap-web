import { lazy } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatCount } from './theme';
import type { FlowChartProps } from './types';

const FlowPlot = lazy(() => import('./recharts/FlowPlot'));

/**
 * What came in and went out in each period, such as points earned and redeemed per day: inflow
 * above the axis, outflow below it, and the difference as a line.
 */
export function FlowChart({
  data,
  label,
  inflowLabel,
  outflowLabel,
  netLabel = 'Net',
  formatValue = formatCount,
  ...state
}: FlowChartProps) {
  return (
    <ChartFrame
      label={label}
      rows={data.map((point) => ({
        name: point.detail ?? point.label,
        value: `${inflowLabel} ${formatValue(point.inflow)}, ${outflowLabel.toLowerCase()} ${formatValue(point.outflow)}`,
      }))}
      {...state}
    >
      <FlowPlot
        data={data}
        label={label}
        inflowLabel={inflowLabel}
        outflowLabel={outflowLabel}
        netLabel={netLabel}
        formatValue={formatValue}
      />
    </ChartFrame>
  );
}

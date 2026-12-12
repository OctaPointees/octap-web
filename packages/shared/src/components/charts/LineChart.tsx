import { lazy } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatCount } from './theme';
import type { LineChartProps } from './types';

const LinePlot = lazy(() => import('./recharts/LinePlot'));

/** How a value changed over time, such as a member's points balance. */
export function LineChart({
  data,
  label,
  formatValue = formatCount,
  onHover,
  brand,
  ...state
}: LineChartProps) {
  return (
    <ChartFrame
      label={label}
      rows={data.map((point) => ({
        name: point.detail ?? point.label,
        value: formatValue(point.value),
      }))}
      {...state}
    >
      <LinePlot
        data={data}
        label={label}
        formatValue={formatValue}
        onHover={onHover}
        brand={brand}
      />
    </ChartFrame>
  );
}

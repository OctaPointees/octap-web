import { lazy } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatCount } from './theme';
import type { SeriesChartProps } from './types';

const SeriesPlot = lazy(() => import('./recharts/SeriesPlot'));

/**
 * Up to three figures over the same labels, each as bars or a line, such as points earned against
 * redeemed. They share one scale. Besides color, bars differ by fill and lines by dash. `marker`
 * draws a named vertical line at one label.
 */
export function SeriesChart({
  data,
  series,
  label,
  formatValue = formatCount,
  marker,
  ...state
}: SeriesChartProps) {
  return (
    <ChartFrame
      label={label}
      rows={data.map((point) => ({
        name: point.label,
        value: series
          .map(({ name }, index) => `${name} ${formatValue(point.values[index])}`)
          .join(', '),
      }))}
      {...state}
    >
      <SeriesPlot
        data={data}
        series={series}
        label={label}
        formatValue={formatValue}
        marker={marker}
      />
    </ChartFrame>
  );
}

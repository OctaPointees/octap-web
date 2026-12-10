import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { ChartTooltip } from '../ChartTooltip';
import { chartTheme, countAxisTop, formatAxisCount } from '../theme';
import type { LineChartProps, LinePoint } from '../types';

const AXIS_TEXT = {
  fill: chartTheme.ink,
  fillOpacity: chartTheme.inkOpacity,
  fontSize: 12,
};

type LinePlotProps = Pick<LineChartProps, 'data' | 'label' | 'onHover'> & {
  formatValue: (value: number) => string;
};

/**
 * The Recharts drawing behind LineChart: a stepped line, since a balance holds its value until the
 * next change, over a faint fill. Loaded on demand, so only pages with charts pay for it.
 */
export default function LinePlot({ data, label, formatValue, onHover }: LinePlotProps) {
  const values = data.map((point) => point.value);
  const top = countAxisTop(Math.max(0, ...values));
  const bottom = Math.min(0, ...values);

  return (
    <AreaChart
      responsive
      data={data}
      title={label}
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      style={{ width: '100%', height: '100%' }}
      onMouseMove={
        onHover &&
        (({ activeTooltipIndex }) => {
          const index = Number(activeTooltipIndex);
          onHover(activeTooltipIndex == null || Number.isNaN(index) ? null : index);
        })
      }
      onMouseLeave={onHover && (() => onHover(null))}
    >
      <defs>
        <linearGradient id="line-chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={chartTheme.mark} stopOpacity={0.2} />
          <stop offset="100%" stopColor={chartTheme.mark} stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid vertical={false} stroke={chartTheme.grid} />
      <XAxis
        dataKey="label"
        axisLine={{ stroke: chartTheme.grid }}
        tickLine={false}
        tickMargin={8}
        tick={AXIS_TEXT}
        interval="preserveStartEnd"
        minTickGap={24}
      />
      <YAxis
        domain={[bottom, top]}
        ticks={bottom < 0 ? undefined : [0, top / 2, top]}
        allowDecimals={false}
        axisLine={false}
        tickLine={false}
        tick={AXIS_TEXT}
        tickFormatter={formatAxisCount}
        width={40}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={{ stroke: chartTheme.ink, strokeOpacity: 0.2 }}
        content={({ active, payload }: TooltipContentProps) => {
          // The caller shows the hovered point's figures in place of a tooltip.
          if (onHover) return null;
          const point = payload?.[0]?.payload as LinePoint | undefined;
          if (!active || !point) return null;
          return (
            <ChartTooltip
              title={point.detail ?? point.label}
              label={label}
              value={formatValue(point.value)}
            />
          );
        }}
      />
      <Area
        type="stepAfter"
        dataKey="value"
        name={label}
        stroke={chartTheme.mark}
        strokeWidth={2}
        fill="url(#line-chart-fill)"
        dot={false}
        activeDot={{ r: 4, fill: chartTheme.mark, strokeWidth: 0 }}
        isAnimationActive={false}
      />
    </AreaChart>
  );
}

import { useId } from 'react';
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

type LinePlotProps = Pick<LineChartProps, 'data' | 'label' | 'onHover' | 'brand'> & {
  formatValue: (value: number) => string;
};

/**
 * The Recharts drawing behind LineChart: a stepped line, since a balance holds its value until the
 * next change, over a faint fill. Loaded on demand, so only pages with charts pay for it.
 */
const RISE = 'var(--color-primary)';
const FALL = 'var(--color-accent)';

export default function LinePlot({ data, label, formatValue, onHover, brand }: LinePlotProps) {
  // One chart's gradients never pick up another's on the same page.
  const id = useId().replace(/:/g, '');
  const values = data.map((point) => point.value);
  const rose = (index: number) =>
    index === 0 ? values[0] >= 0 : values[index] >= values[index - 1];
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
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={chartTheme.mark} stopOpacity={brand ? 0.3 : 0.2} />
          <stop
            offset="100%"
            stopColor={brand ? FALL : chartTheme.mark}
            stopOpacity={brand ? 0.02 : 0}
          />
        </linearGradient>
        <linearGradient id={`${id}-stroke`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={RISE} />
          <stop offset="100%" stopColor={FALL} />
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
        cursor={{
          stroke: chartTheme.ink,
          strokeOpacity: brand ? 0.35 : 0.2,
          strokeDasharray: brand ? '4 4' : undefined,
        }}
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
        stroke={brand ? `url(#${id}-stroke)` : chartTheme.mark}
        strokeWidth={2}
        fill={`url(#${id}-fill)`}
        dot={false}
        activeDot={
          brand
            ? ({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) => {
                const color = rose(index ?? 0) ? RISE : FALL;
                return (
                  <g>
                    <circle cx={cx} cy={cy} r={11} fill={color} fillOpacity={0.18} />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill={color}
                      stroke="var(--color-base-100)"
                      strokeWidth={2}
                    />
                  </g>
                );
              }
            : { r: 4, fill: chartTheme.mark, strokeWidth: 0 }
        }
        isAnimationActive={false}
      />
    </AreaChart>
  );
}

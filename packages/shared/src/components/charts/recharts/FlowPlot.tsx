import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { chartTheme, formatAxisCount } from '../theme';
import type { FlowChartProps, FlowPoint } from '../types';

const AXIS_TEXT = {
  fill: chartTheme.ink,
  fillOpacity: chartTheme.inkOpacity,
  fontSize: 12,
};

// Brand colours, not green and red: redeeming isn't a loss, and points aren't a traded price.
const IN = 'var(--color-primary)';
const OUT = 'var(--color-accent)';

type FlowPlotProps = Pick<FlowChartProps, 'data' | 'label' | 'inflowLabel' | 'outflowLabel'> & {
  netLabel: string;
  formatValue: (value: number) => string;
};

/** A point as drawn: outflow negative, so it sits below the axis, and the net. */
type DrawnPoint = FlowPoint & { below: number; net: number };

/** The Recharts drawing behind FlowChart. Loaded on demand, so only pages with charts pay for it. */
export default function FlowPlot({
  data,
  label,
  inflowLabel,
  outflowLabel,
  netLabel,
  formatValue,
}: FlowPlotProps) {
  const drawn: DrawnPoint[] = data.map((point) => ({
    ...point,
    below: -point.outflow,
    net: point.inflow - point.outflow,
  }));
  const rows = (point: DrawnPoint): [string, string][] => [
    [inflowLabel, point.inflow ? `+${formatValue(point.inflow)}` : formatValue(0)],
    [outflowLabel, point.outflow ? `-${formatValue(point.outflow)}` : formatValue(0)],
    [netLabel, `${point.net > 0 ? '+' : ''}${formatValue(point.net)}`],
  ];

  return (
    <ComposedChart
      responsive
      data={drawn}
      title={label}
      stackOffset="sign"
      barCategoryGap="15%"
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      style={{ width: '100%', height: '100%' }}
    >
      <CartesianGrid vertical={false} stroke={chartTheme.grid} />
      <XAxis
        dataKey="label"
        axisLine={false}
        tickLine={false}
        tickMargin={8}
        tick={AXIS_TEXT}
        interval="preserveStartEnd"
        minTickGap={24}
      />
      <YAxis
        allowDecimals={false}
        axisLine={false}
        tickLine={false}
        tick={AXIS_TEXT}
        tickFormatter={(value: number) =>
          `${value < 0 ? '-' : ''}${formatAxisCount(Math.abs(value))}`
        }
        width={44}
      />
      <ReferenceLine y={0} stroke={chartTheme.ink} strokeOpacity={0.3} />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: chartTheme.ink, fillOpacity: chartTheme.cursorOpacity }}
        content={({ active, payload }: TooltipContentProps) => {
          const point = payload?.[0]?.payload as DrawnPoint | undefined;
          if (!active || !point) return null;
          return (
            <div className="min-w-40 rounded-field bg-neutral px-2.5 py-1.5 text-xs whitespace-nowrap text-neutral-content shadow-sm">
              <p className="mb-1 opacity-70">{point.detail ?? point.label}</p>
              {rows(point).map(([name, value]) => (
                <p key={name} className="flex items-center justify-between gap-4">
                  <span>{name}</span>
                  <span className="font-semibold tabular-nums">{value}</span>
                </p>
              ))}
            </div>
          );
        }}
      />
      <Bar
        dataKey="inflow"
        name={inflowLabel}
        stackId="flow"
        fill={IN}
        fillOpacity={0.8}
        radius={2}
        maxBarSize={18}
        isAnimationActive={false}
      />
      <Bar
        dataKey="below"
        name={outflowLabel}
        stackId="flow"
        fill={OUT}
        fillOpacity={0.8}
        radius={2}
        maxBarSize={18}
        isAnimationActive={false}
      />
      <Line
        dataKey="net"
        name={netLabel}
        type="monotone"
        stroke={chartTheme.ink}
        strokeOpacity={0.7}
        strokeWidth={1.5}
        dot={false}
        isAnimationActive={false}
      />
    </ComposedChart>
  );
}

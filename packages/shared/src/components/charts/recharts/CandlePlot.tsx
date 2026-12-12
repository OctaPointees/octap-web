import {
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
  type TooltipContentProps,
} from 'recharts';
import { chartTheme, countAxisTop, formatAxisCount } from '../theme';
import type { CandleChartProps, CandlePoint } from '../types';
import { t } from '../../../i18n';

const AXIS_TEXT = {
  fill: chartTheme.ink,
  fillOpacity: chartTheme.inkOpacity,
  fontSize: 12,
};

const UP = 'var(--color-success)';
const DOWN = 'var(--color-error)';

type CandlePlotProps = Pick<CandleChartProps, 'data' | 'label'> & {
  formatValue: (value: number) => string;
};

/**
 * One candle. Recharts lays the bar out over the period's range, low to high, which is the wick;
 * the body is cut from it between open and close. A period with no movement is a short flat line.
 */
function Candle(bar: BarShapeProps) {
  const point = bar.payload as CandlePoint;
  const { x = 0, y = 0, width = 0, height = 0 } = bar;
  const color = point.close >= point.open ? UP : DOWN;
  const range = point.high - point.low;
  const at = (value: number) => (range ? y + ((point.high - value) / range) * height : y);
  const bodyTop = at(Math.max(point.open, point.close));
  const bodyHeight = Math.max(2, at(Math.min(point.open, point.close)) - bodyTop);
  const center = x + width / 2;
  const bodyWidth = Math.max(3, Math.min(width * 0.7, 14));

  return (
    <g opacity={bar.isActive ? 1 : 0.9}>
      <line x1={center} x2={center} y1={y} y2={y + height} stroke={color} strokeWidth={1.5} />
      <rect
        x={center - bodyWidth / 2}
        y={bodyTop}
        width={bodyWidth}
        height={bodyHeight}
        rx={1.5}
        fill={color}
      />
    </g>
  );
}

/** The tooltip: the period, then its open, close, high and low. */
function CandleTooltip({
  point,
  formatValue,
}: {
  point: CandlePoint;
  formatValue: (value: number) => string;
}) {
  const rows: [string, number][] = [
    [t('components.candlePlot.open'), point.open],
    [t('components.candlePlot.close'), point.close],
    [t('components.candlePlot.high'), point.high],
    [t('components.candlePlot.low'), point.low],
  ];
  return (
    <div className="min-w-36 rounded-field bg-neutral px-2.5 py-1.5 text-xs whitespace-nowrap text-neutral-content shadow-sm">
      <p className="mb-1 opacity-70">{point.detail ?? point.label}</p>
      {rows.map(([name, value]) => (
        <p key={name} className="flex items-center justify-between gap-4">
          <span>{name}</span>
          <span className="font-semibold tabular-nums">{formatValue(value)}</span>
        </p>
      ))}
    </div>
  );
}

/** The Recharts drawing behind CandleChart. Loaded on demand, so only pages with charts pay for it. */
export default function CandlePlot({ data, label, formatValue }: CandlePlotProps) {
  const top = countAxisTop(Math.max(0, ...data.map((point) => point.high)));
  // Below zero only when a value went negative, such as a net change that fell.
  const lowest = Math.min(0, ...data.map((point) => point.low));
  const bottom = lowest < 0 ? -countAxisTop(-lowest) : 0;

  return (
    <BarChart
      responsive
      data={data}
      title={label}
      barCategoryGap="20%"
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      style={{ width: '100%', height: '100%' }}
    >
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
        ticks={bottom < 0 ? [bottom, 0, top] : [0, top / 2, top]}
        allowDecimals={false}
        axisLine={false}
        tickLine={false}
        tick={AXIS_TEXT}
        tickFormatter={(value: number) =>
          `${value < 0 ? '-' : ''}${formatAxisCount(Math.abs(value))}`
        }
        width={40}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: chartTheme.ink, fillOpacity: chartTheme.cursorOpacity }}
        content={({ active, payload }: TooltipContentProps) => {
          const point = payload?.[0]?.payload as CandlePoint | undefined;
          return active && point ? <CandleTooltip point={point} formatValue={formatValue} /> : null;
        }}
      />
      <Bar
        // A range bar from low to high: Recharts draws it over the wick's extent.
        dataKey={(point: CandlePoint) => [point.low, point.high]}
        name={label}
        shape={Candle}
        // A day with no movement still gets a flat candle.
        minPointSize={2}
        isAnimationActive={false}
      />
    </BarChart>
  );
}

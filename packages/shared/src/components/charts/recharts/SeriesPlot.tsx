import { useId } from 'react';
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
import type { SeriesChartProps, SeriesPoint } from '../types';

const AXIS_TEXT = {
  fill: chartTheme.ink,
  fillOpacity: chartTheme.inkOpacity,
  fontSize: 12,
};

const COLORS = ['var(--color-primary)', 'var(--color-info)', 'var(--color-warning)'];
/** Solid, dashed, dotted, so lines differ without their colors. */
const DASHES = [undefined, '6 3', '2 3'];

type SeriesPlotProps = Pick<SeriesChartProps, 'data' | 'series' | 'label' | 'marker'> & {
  formatValue: (value: number) => string;
};

/** A series as the legend and tooltip show it: a line as drawn, or a filled or striped square. */
function Swatch({ index, line, pattern }: { index: number; line: boolean; pattern: string }) {
  return (
    <svg width="18" height="10" aria-hidden className="shrink-0">
      {line ? (
        <line
          x1="0"
          x2="18"
          y1="5"
          y2="5"
          stroke={COLORS[index]}
          strokeWidth="2"
          strokeDasharray={DASHES[index]}
        />
      ) : (
        <rect x="4" width="10" height="10" rx="2" fill={pattern} stroke={COLORS[index]} />
      )}
    </svg>
  );
}

/** The Recharts drawing behind SeriesChart. Loaded on demand, so only pages with charts pay for it. */
export default function SeriesPlot({ data, series, label, formatValue, marker }: SeriesPlotProps) {
  const id = useId();
  const drawn = series.map((one, index) => ({ ...one, slot: one.slot ?? index }));
  // The first is filled; the others are striped, each way.
  const fillOf = (index: number) => (index === 0 ? COLORS[0] : `url(#${id}-${index})`);

  return (
    <div className="flex size-full flex-col">
      <div className="min-h-0 flex-1">
        <ComposedChart
          responsive
          data={data}
          title={label}
          barCategoryGap="20%"
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          style={{ width: '100%', height: '100%' }}
        >
          <defs>
            {COLORS.map((_, index) => (
              <pattern
                key={index}
                id={`${id}-${index}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform={`rotate(${index === 1 ? 45 : -45})`}
              >
                <rect width="6" height="6" fill={COLORS[index]} fillOpacity={0.2} />
                <rect width="3" height="6" fill={COLORS[index]} />
              </pattern>
            ))}
          </defs>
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
            axisLine={false}
            tickLine={false}
            tick={AXIS_TEXT}
            tickFormatter={(value: number) =>
              `${value < 0 ? '-' : ''}${formatAxisCount(Math.abs(value))}`
            }
            width={44}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ fill: chartTheme.ink, fillOpacity: chartTheme.cursorOpacity }}
            content={({ active, payload }: TooltipContentProps) => {
              const point = payload?.[0]?.payload as SeriesPoint | undefined;
              if (!active || !point) return null;
              return (
                <div className="min-w-36 rounded-field bg-neutral px-2.5 py-1.5 text-xs whitespace-nowrap text-neutral-content shadow-sm">
                  <p className="mb-1 opacity-70">{point.label}</p>
                  {series.map(({ name }, index) => (
                    <p key={index} className="flex items-center justify-between gap-4">
                      <span>{name}</span>
                      <span className="font-semibold tabular-nums">
                        {formatValue(point.values[index])}
                      </span>
                    </p>
                  ))}
                </div>
              );
            }}
          />
          {marker && (
            <ReferenceLine
              x={marker.at}
              stroke={chartTheme.ink}
              strokeOpacity={0.5}
              strokeDasharray="4 3"
              label={{ value: marker.name, position: 'insideTopRight', ...AXIS_TEXT }}
            />
          )}
          {drawn.map(({ name, type, slot }, index) =>
            type === 'bar' ? (
              <Bar
                key={index}
                dataKey={(point: SeriesPoint) => point.values[index]}
                name={name}
                fill={fillOf(slot)}
                stroke={COLORS[slot]}
                radius={2}
                maxBarSize={18}
                isAnimationActive={false}
              />
            ) : (
              <Line
                key={index}
                dataKey={(point: SeriesPoint) => point.values[index]}
                name={name}
                type="monotone"
                stroke={COLORS[slot]}
                strokeWidth={2}
                strokeDasharray={DASHES[slot]}
                dot={false}
                isAnimationActive={false}
              />
            ),
          )}
        </ComposedChart>
      </div>
      <ul className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {drawn.map(({ name, type, slot }, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <Swatch index={slot} line={type === 'line'} pattern={fillOf(slot)} />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

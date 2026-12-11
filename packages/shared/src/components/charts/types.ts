import type { ReactNode } from 'react';

/**
 * What pages pass to a chart. These types never mention a chart library, so a chart can change
 * library without any page changing.
 */

/** Shared by every chart: its size and what to show instead of data. */
export interface ChartStateProps {
  loading?: boolean;
  error?: unknown;
  /** A retry is in progress. */
  retrying?: boolean;
  onRetry?: () => void;
  emptyMessage?: string;
  /** Shown while loading, in place of the default skeleton. */
  placeholder?: ReactNode;
  /** Height of the plot in pixels, or `fill` to take the height of its parent. */
  height?: number | 'fill';
}

/** One period in a count chart. */
export interface CountPoint {
  /** Short text for the axis, such as "Nov 15". */
  label: string;
  value: number;
  /** Longer text for the tooltip, such as "Nov 15 to Nov 21". Defaults to `label`. */
  detail?: string;
}

export interface CountChartProps extends ChartStateProps {
  /** Oldest period first. The last one is highlighted as the latest. */
  data: CountPoint[];
  /** What is being counted, such as "New members". */
  label: string;
  formatValue?: (value: number) => string;
}

/** One reading in a line chart. */
export interface LinePoint {
  /** Short text for the axis, such as "Nov 15". */
  label: string;
  value: number;
  /** Longer text for the tooltip, such as "Nov 15, 14:02, earned 120". Defaults to `label`. */
  detail?: string;
}

export interface LineChartProps extends ChartStateProps {
  /** Oldest first. */
  data: LinePoint[];
  /** What the line measures, such as "Balance". */
  label: string;
  formatValue?: (value: number) => string;
  /**
   * The point under the pointer, by its index in `data`, or null once it leaves. With it, the
   * chart draws no tooltip of its own: the caller shows the point's figures.
   */
  onHover?: (index: number | null) => void;
  /**
   * Draw it in the brand's magenta into indigo, with a dashed guide on hover and the hovered point
   * coloured by whether it rose (magenta) or fell (indigo). For a headline chart, such as the
   * dashboard's overview.
   */
  brand?: boolean;
}

/** One period in a candlestick chart. */
export interface CandlePoint {
  /** Short text for the axis, such as "Nov 15". */
  label: string;
  /** The value when the period began, and when it ended. */
  open: number;
  close: number;
  /** The highest and lowest the value reached in the period. */
  high: number;
  low: number;
  /** Longer text for the tooltip heading, such as "15 Nov 2026". Defaults to `label`. */
  detail?: string;
}

export interface CandleChartProps extends ChartStateProps {
  /** Oldest period first. */
  data: CandlePoint[];
  /** What is measured, such as "Balance". */
  label: string;
  formatValue?: (value: number) => string;
}

/** One period in a flow chart: what came in and what went out. */
export interface FlowPoint {
  /** Short text for the axis, such as "Nov 15". */
  label: string;
  /** Both as positive numbers; the chart draws `outflow` below the axis. */
  inflow: number;
  outflow: number;
  /** Longer text for the tooltip heading, such as "15 Nov 2026". Defaults to `label`. */
  detail?: string;
}

export interface FlowChartProps extends ChartStateProps {
  /** Oldest period first. */
  data: FlowPoint[];
  /** What the chart shows, such as "Points earned and redeemed". */
  label: string;
  /** Names for each side and the difference, such as "Earned", "Redeemed" and "Net". */
  inflowLabel: string;
  outflowLabel: string;
  netLabel?: string;
  formatValue?: (value: number) => string;
}

/** One label in a series chart, with a value for each series, in their order. */
export interface SeriesPoint {
  /** Short text for the axis, such as "Nov 15". */
  label: string;
  values: number[];
}

export interface SeriesChartProps extends ChartStateProps {
  data: SeriesPoint[];
  /** Up to three, all in the same unit. */
  series: {
    name: string;
    type: 'bar' | 'line';
    /** Its place among all the series, which sets its color, when some are left out. */
    slot?: number;
  }[];
  /** What the chart shows, such as "Points earned and redeemed". */
  label: string;
  formatValue?: (value: number) => string;
}

/** One slice of a donut chart. */
export interface SharePoint {
  label: string;
  value: number;
  /** A CSS color, such as `var(--color-success)`. */
  color: string;
}

export interface DonutChartProps extends ChartStateProps {
  /** The slices, in the order they go round from the top. */
  data: SharePoint[];
  /** What the chart shows, such as "Points by outcome". */
  label: string;
  /** Written in the hole: the total, with this caption under it, such as "points". */
  totalCaption?: string;
  formatValue?: (value: number) => string;
}

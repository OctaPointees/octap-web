import type { ChartData } from './readers';
import { t } from '@octap/shared/i18n';

/**
 * How a chart in an answer can be looked at, whatever the assistant picked. Every view draws the data
 * the answer already has, so switching asks nothing. Type imports only, so `node --test` can check it.
 */
export type ChartView = 'bar' | 'line' | 'mixed' | 'donut' | 'table';

/** The view the answer came with. */
export function ownView(chart: ChartData): ChartView {
  if (chart.kind === 'single') return chart.type;
  const [first, ...others] = chart.series;
  return others.some(({ type }) => type !== first.type) ? 'mixed' : first.type;
}

/** The views that fit, the answer's own among them. */
export function viewsOf(chart: ChartData): ChartView[] {
  const own = ownView(chart);
  // Parts of a whole have no order to draw a line through, and a run of days is no whole.
  if (own === 'donut') return ['donut', 'bar', 'table'];
  return own === 'mixed' ? ['mixed', 'bar', 'line', 'table'] : ['bar', 'line', 'table'];
}

/** A series as drawn: its place among all of them keeps its color while others are hidden. */
export interface DrawnSeries {
  name: string;
  type: 'bar' | 'line';
  slot: number;
}

/** The series and values left to draw in a view, with the hidden ones out. */
export function drawnSeries(
  chart: Extract<ChartData, { kind: 'series' }>,
  view: ChartView,
  hidden: ReadonlySet<number>,
): { series: DrawnSeries[]; data: { label: string; values: number[] }[] } {
  const kept = chart.series
    .map(({ name, type }, slot): DrawnSeries => ({
      name,
      type: view === 'bar' || view === 'line' ? view : type,
      slot,
    }))
    .filter(({ slot }) => !hidden.has(slot));
  return {
    series: kept,
    data: chart.data.map(({ label, values }) => ({
      label,
      values: kept.map(({ slot }) => values[slot]),
    })),
  };
}

/** A chart's values as a table, hidden series left out. */
export function tableOf(
  chart: ChartData,
  hidden: ReadonlySet<number>,
): { columns: string[]; rows: (string | number)[][] } {
  if (chart.kind === 'single')
    return {
      columns: ['', t('components.chartViews.value')],
      rows: chart.data.map(({ label, value }) => [label, value]),
    };
  const { series, data } = drawnSeries(chart, 'table', hidden);
  return {
    columns: ['', ...series.map(({ name }) => name)],
    rows: data.map(({ label, values }) => [label, ...values]),
  };
}

/** Enough points that grouping them, or looking at the period before, says something. */
const MIN_PERIOD_POINTS = 7;

/** Changes that need other data, as the question that asks for them. */
export function chartQuestions(chart: ChartData): { label: string; question: string }[] {
  if (!chart.title || ownView(chart) === 'donut' || chart.data.length < MIN_PERIOD_POINTS)
    return [];
  const name = `"${chart.title}"`;
  return [
    {
      label: t('components.chartViews.byWeek'),
      question: t('components.chartViews.showNameByWeek', {
        name: name,
      }),
    },
    {
      label: t('components.chartViews.byMonth'),
      question: t('components.chartViews.showNameByMonth', {
        name: name,
      }),
    },
    {
      label: t('components.chartViews.compareWithThePeriodBefore'),
      question: t('components.chartViews.compareNameWithThePeriodBefore', {
        name: name,
      }),
    },
  ];
}

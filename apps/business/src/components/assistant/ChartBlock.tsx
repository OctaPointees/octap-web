import { useContext, useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import {
  CaretDown,
  ChartBar,
  ChartLine,
  ChartLineUp,
  ChartPieSlice,
  Table,
  type Icon,
} from 'phosphor-react';
import { CountChart, DonutChart, LineChart, SeriesChart } from '@octap/shared/components/charts';
import { item, popup } from '@/components/layout/menuStyles';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import {
  chartQuestions,
  drawnSeries,
  ownView,
  tableOf,
  viewsOf,
  type ChartView,
} from './chartViews';
import { AskContext } from './contexts';
import type { ChartData, SingleChart } from './readers';
import { TableBlock } from './TableBlock';
import { t } from '@octap/shared/i18n';

/** Donut slices take the theme's colors in turn. */
const SLICE_COLORS = [
  'var(--color-primary)',
  'var(--color-success)',
  'var(--color-error)',
  'var(--color-info)',
  'var(--color-warning)',
  'var(--color-secondary)',
  'var(--color-accent)',
];

const VIEWS: Record<ChartView, { label: string; icon: Icon }> = {
  mixed: {
    get label() {
      return t('components.chartBlock.barsAndLine');
    },

    icon: ChartLineUp,
  },
  bar: {
    get label() {
      return t('components.chartBlock.bars');
    },

    icon: ChartBar,
  },
  line: {
    get label() {
      return t('components.chartBlock.line');
    },

    icon: ChartLine,
  },
  donut: {
    get label() {
      return t('components.chartBlock.partsOfAWhole');
    },

    icon: ChartPieSlice,
  },
  table: {
    get label() {
      return t('components.chartBlock.table');
    },

    icon: Table,
  },
};

/**
 * A chart in an answer: one figure as a line, bars or a donut, or a few together. The user can look at
 * it another way, hide a figure, and ask for what needs other data, such as another grouping.
 */
export function ChartBlock({ chart }: { chart: ChartData }) {
  const ask = useContext(AskContext);
  const [view, setView] = useState<ChartView>(() => ownView(chart));
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());

  const questions = ask ? chartQuestions(chart) : [];

  const toggleSeries = (slot: number) => {
    const next = new Set(hidden);
    if (next.has(slot)) next.delete(slot);
    else next.add(slot);
    setHidden(next);
  };

  return (
    <figure className="my-2 rounded-field bg-base-200 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="min-w-0 text-xs font-semibold">{chart.title}</figcaption>
        <div
          role="group"
          aria-label={t('components.chartBlock.showAs')}
          className="flex rounded-field bg-base-300 p-0.5"
        >
          {viewsOf(chart).map((option) => {
            const { label, icon: ViewIcon } = VIEWS[option];
            return (
              <button
                key={option}
                type="button"
                aria-label={label}
                aria-pressed={view === option}
                title={label}
                onClick={() => setView(option)}
                className={cn(
                  'flex size-6 cursor-pointer items-center justify-center rounded-field opacity-60 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary',
                  { 'bg-base-100 text-primary opacity-100': view === option },
                )}
              >
                <ViewIcon size={14} aria-hidden />
              </button>
            );
          })}
        </div>
      </div>

      <ChartPlot chart={chart} view={view} hidden={hidden} />

      {(chart.kind === 'series' || questions.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {chart.kind === 'series' &&
            chart.series.map(({ name }, slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={!hidden.has(slot)}
                // The last one stays: an empty chart shows nothing to turn back on from.
                disabled={!hidden.has(slot) && hidden.size === chart.series.length - 1}
                title={
                  hidden.has(slot)
                    ? t('components.chartBlock.showName', {
                        name: name,
                      })
                    : t('components.chartBlock.hideName', {
                        name: name,
                      })
                }
                onClick={() => toggleSeries(slot)}
                className={cn(
                  'cursor-pointer rounded-full border border-base-content/15 px-2 py-0.5 outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default disabled:hover:border-base-content/15',
                  { 'line-through opacity-50': hidden.has(slot) },
                )}
              >
                {name}
              </button>
            ))}
          {ask && questions.length > 0 && (
            <Menu.Root>
              <Menu.Trigger className="ml-auto flex cursor-pointer items-center gap-1 rounded-field px-2 py-0.5 opacity-70 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-primary">
                {t('components.chartBlock.change')} <CaretDown size={12} aria-hidden />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="end" className="z-50">
                  <Menu.Popup className={cn(popup, 'min-w-44')}>
                    {questions.map(({ label, question }) => (
                      <Menu.Item key={label} className={item} onClick={() => ask(question)}>
                        {label}
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </div>
      )}
    </figure>
  );
}

interface ChartPlotProps {
  chart: ChartData;
  view: ChartView;
  hidden: ReadonlySet<number>;
}

function ChartPlot({ chart, view, hidden }: ChartPlotProps) {
  const label = chart.title ?? t('components.chartBlock.chart');
  if (view === 'table') return <TableBlock table={tableOf(chart, hidden)} />;
  if (chart.kind === 'series') {
    const { series, data } = drawnSeries(chart, view, hidden);
    return <SeriesChart data={data} series={series} label={label} height={190} />;
  }
  if (view === 'line') return <LineChart data={chart.data} label={label} height={160} />;
  if (view === 'donut') return <Donut data={chart.data} label={label} />;
  return <CountChart data={chart.data} label={label} height={160} />;
}

/**
 * Parts of a whole beside their names. Sized by the room the chart has, not the window: the chat page
 * is wide and the bubble's box is narrow.
 */
function Donut({ data, label }: { data: SingleChart['data']; label: string }) {
  const total = data.reduce((sum, { value }) => sum + value, 0);
  return (
    <div className="@container">
      <div className="mx-auto flex max-w-xl items-center gap-4 @md:gap-10 @md:py-2">
        <div className="size-28 shrink-0 @md:size-44">
          <DonutChart
            data={data.map((point, index) => ({
              ...point,
              color: SLICE_COLORS[index % SLICE_COLORS.length],
            }))}
            label={label}
            height="fill"
          />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1 text-xs @md:gap-2 @md:text-sm">
          {data.map((point, index) => (
            <li key={index} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full @md:size-2.5"
                style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }}
              />
              <span className="min-w-0 flex-1 truncate">{point.label}</span>
              <span className="font-semibold tabular-nums">{fmtNumber(point.value)}</span>
              {total > 0 && (
                <span className="w-9 shrink-0 text-right tabular-nums opacity-60">
                  {Math.round((point.value / total) * 100)}%
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

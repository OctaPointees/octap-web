import { lazy } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatCount } from './theme';
import type { CandleChartProps } from './types';
import { t } from '../../i18n';

const CandlePlot = lazy(() => import('./recharts/CandlePlot'));

/** How a value opened, closed and swung in each period, such as a member's daily balance. */
export function CandleChart({
  data,
  label,
  formatValue = formatCount,
  ...state
}: CandleChartProps) {
  return (
    <ChartFrame
      label={label}
      rows={data.map((point) => ({
        name: point.detail ?? point.label,
        value: t('components.candleChart.openedOpenClosedCloseHighHigh', {
          open: formatValue(point.open),
          close: formatValue(point.close),
          high: formatValue(point.high),
          low: formatValue(point.low),
        }),
      }))}
      {...state}
    >
      <CandlePlot data={data} label={label} formatValue={formatValue} />
    </ChartFrame>
  );
}

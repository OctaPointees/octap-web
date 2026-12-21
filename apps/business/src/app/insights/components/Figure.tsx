import { Link } from 'react-router';
import { AnimatedNumber } from '@/components/shared/AnimatedNumber';
import { FigureExplanation } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

/** One figure of an Insights card: its label, the number, an optional note and what it means. */
export function Figure({
  label,
  value,
  signed,
  suffix,
  note,
  explanation,
  tone,
  to,
}: {
  label: string;
  /** Null when there is nothing to measure yet: shows "-". */
  value: number | null;
  /** Show "+" on a gain as well as "-" on a loss. */
  signed?: boolean;
  /** After the number, such as "%". */
  suffix?: string;
  note?: string;
  explanation: string;
  tone?: 'good' | 'warning';
  to?: string;
}) {
  const number =
    value === null ? (
      '-'
    ) : (
      <>
        <AnimatedNumber value={value} signed={signed} />
        {suffix}
      </>
    );
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs opacity-70">{label}</dt>
      <dd
        className={cn('text-lg font-semibold tracking-tight tabular-nums', {
          'text-success': tone === 'good',
          'text-warning': tone === 'warning',
        })}
      >
        {to ? (
          <Link
            to={to}
            className="underline decoration-dotted underline-offset-4 hover:decoration-solid"
            title={t('insights.insights.showTheValueList', {
              value: label.toLowerCase(),
            })}
          >
            {number}
          </Link>
        ) : (
          number
        )}
      </dd>
      {note && <dd className="text-xs tabular-nums opacity-70">{note}</dd>}
      <FigureExplanation as="dd">{explanation}</FigureExplanation>
    </div>
  );
}

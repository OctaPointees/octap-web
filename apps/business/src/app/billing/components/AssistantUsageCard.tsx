import type { ConsoleAssistantUsageAssistantUsageResponse as AssistantUsageSummary } from '@octap/internal-sdk';
import { ArrowCircleDown, ArrowCircleUp, ChatCircleDots, Coins, type Icon } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { Card, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { fmtCompact, fmtDate, fmtNumber } from '@/utils/format';

/** Tokens the model read and wrote. Cached input is part of the input, so it isn't added again. */
const tokensOf = (row: { inputTokens: number; outputTokens: number }) =>
  row.inputTokens + row.outputTokens;

/** One total in the strip: its name over its value, with its icon on the right. */
function Stat({
  label,
  value,
  hint,
  icon: StatIcon,
}: {
  label: string;
  value: number;
  /** Shown on hover, with the exact value. */
  hint: string;
  icon: Icon;
}) {
  return (
    <div
      title={`${fmtNumber(value)}, ${hint}`}
      className="flex flex-1 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 lg:px-5 lg:py-1 lg:first:pl-0 lg:last:pr-0"
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="truncate text-xs opacity-60">{label}</span>
        <span className="text-2xl leading-none font-bold tabular-nums">{fmtCompact(value)}</span>
      </div>
      <StatIcon size={22} className="shrink-0 opacity-50" aria-hidden />
    </div>
  );
}

/**
 * What the dashboard assistant used, for the Owner: OpenAI tokens and replies over the last 30
 * days. Licenses don't limit tokens yet, so it shows use without a limit.
 */
export function AssistantUsageCard({
  summary,
  error,
  onRetry,
}: {
  summary: AssistantUsageSummary | undefined;
  error: unknown;
  onRetry: () => void;
}) {
  const body = () => {
    if (error) return <ErrorState error={error} onRetry={onRetry} />;
    if (!summary) return <Loader variant="loading2" size="md" block className="min-h-16" />;
    const { totals } = summary;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col divide-y divide-base-300 lg:flex-row lg:divide-x lg:divide-y-0">
          <Stat
            label={t('billing.assistantUsage.totalTokens')}
            value={tokensOf(totals)}
            hint={t('billing.assistantUsage.inputAndOutput')}
            icon={Coins}
          />
          <Stat
            label={t('billing.assistantUsage.inputTokens')}
            value={totals.inputTokens}
            hint={t('billing.assistantUsage.cachedValue', {
              cached: fmtCompact(totals.cacheReadTokens),
            })}
            icon={ArrowCircleDown}
          />
          <Stat
            label={t('billing.assistantUsage.outputTokens')}
            value={totals.outputTokens}
            hint={t('billing.assistantUsage.writtenByTheModel')}
            icon={ArrowCircleUp}
          />
          <Stat
            label={t('billing.assistantUsage.replies')}
            value={totals.turns}
            hint={t('billing.assistantUsage.modelCalls', {
              count: totals.modelCalls,
              calls: fmtNumber(totals.modelCalls),
            })}
            icon={ChatCircleDots}
          />
        </div>

        {totals.partialTurns > 0 && (
          <p className="text-xs opacity-60">
            {t('billing.assistantUsage.someRepliesWereCutOff', {
              count: totals.partialTurns,
              partial: fmtNumber(totals.partialTurns),
            })}
          </p>
        )}
      </div>
    );
  };

  return (
    <Card
      title={t('billing.assistantUsage.assistantUsage')}
      actions={
        summary && (
          <span className="text-xs opacity-60">
            {t('billing.assistantUsage.fromTo', {
              from: fmtDate(summary.from),
              to: fmtDate(new Date(Date.parse(summary.to) - 1).toISOString()),
            })}
          </span>
        )
      }
      className="animate-rise [animation-delay:180ms]"
    >
      {body()}
    </Card>
  );
}

import { t } from '@octap/shared/i18n';
import { cn } from '@octap/shared/utils';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { useAssistantUsage } from '@/app/billing/hooks/useAssistantUsage';
import { useAssistantAllowance } from '@/app/billing/hooks/useLicense';
import { fmtCompact, fmtNumber } from '@/utils/format';

/**
 * The dashboard assistant's tokens over the last 30 days, for the Owner: the total, then a bar split
 * between input and output with each number inset in its piece. The bar stands upright when the
 * part is narrow and lies flat when it is wide.
 */
export function AssistantUsagePart() {
  const usage = useAssistantUsage();
  const allowance = useAssistantAllowance();

  if (usage.error)
    return (
      <section className="rounded-box border border-base-300 bg-base-100 part-wash p-5">
        <ErrorState error={usage.error} onRetry={() => void usage.refetch()} />
      </section>
    );
  if (!usage.data)
    return (
      <section className="rounded-box border border-base-300 bg-base-100 part-wash p-5">
        <Loader variant="loading2" size="md" block className="min-h-32" />
      </section>
    );

  const { inputTokens, outputTokens } = usage.data.totals;
  const total = inputTokens + outputTokens;
  const shares = [
    { key: 'input', label: t('billing.assistantUsage.inputTokens'), value: inputTokens },
    { key: 'output', label: t('billing.assistantUsage.outputTokens'), value: outputTokens },
  ];
  // With no tokens yet the two halves are equal.
  const weightOf = (value: number) => (total ? value : 1);

  return (
    <section className="flex flex-col gap-5 rounded-box border border-base-300 bg-base-100 part-wash p-5">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">{t('billing.assistantUsage.totalTokens')}</h2>
          <span className="text-xs opacity-60">{t('billing.assistantUsage.lastThirtyDays')}</span>
        </div>
        <div className="text-4xl font-bold tabular-nums" title={fmtNumber(total)}>
          {fmtCompact(total)}
        </div>
        {allowance.allowed !== null && (
          <p className={cn('mt-1 text-xs', allowance.usedUp ? 'text-error' : 'opacity-70')}>
            {t('billing.assistantUsage.thisLicenseMonthUsedOfAllowed', {
              used: fmtCompact(allowance.used),
              allowed: fmtCompact(allowance.allowed),
            })}
          </p>
        )}
      </div>

      {/*
       * The bar, split by share, with each side's name and number inset in its piece. Upright when
       * the part is narrow, side by side from @md. A piece never shrinks below its own text, so a
       * small share stays readable.
       */}
      <div className="flex min-h-32 flex-1 flex-col gap-0.5 overflow-hidden rounded-field @md:flex-row">
        {shares.map((share, index) => (
          <div
            key={share.key}
            title={fmtNumber(share.value)}
            // Grows by its share of the tokens, which comes from the data, so it can't be a class.
            style={{ flexGrow: weightOf(share.value), flexBasis: 0 }}
            className={cn('flex flex-col justify-end gap-1 p-3', {
              'bg-primary text-primary-content': index === 0,
              'bg-primary/20': index === 1,
            })}
          >
            <span className="text-xs opacity-80">{share.label}</span>
            <span className="text-2xl leading-none font-bold tabular-nums">
              {fmtCompact(share.value)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

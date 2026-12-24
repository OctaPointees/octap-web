import { useState } from 'react';
import { WarningCircle } from 'phosphor-react';
import type { ConsoleIssuanceBudgetReadResponse } from '@octap/internal-sdk';
import { FormField, Switch, TextInput } from '@/components/shared/Controls';
import { ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDateTime, fmtNumber } from '@/utils/format';
import { t } from '@octap/shared/i18n';
import {
  ALERT_LIMITS,
  fromDraft,
  isDirty,
  toDraft,
  type BudgetAlerts,
  type BudgetAlertsDraft,
  type DraftErrors,
} from '../domain/budgetAlerts';
import { useIssuanceBudget } from '@/app/dashboard/hooks/useDashboardData';
import { useBudgetAlerts, useSaveBudgetAlerts } from '../hooks/useBudgetAlerts';
import { SettingsForm } from './SettingsForms';

type Budget = ConsoleIssuanceBudgetReadResponse;

/**
 * How much of the budget is used, on its fullest shard, with a mark at each of the Owner's alert
 * percentages: the share that decides when an earn starts waiting.
 */
export function BudgetMeter({ budget, percents }: { budget: Budget; percents: number[] }) {
  const used = Math.min(100, Math.max(0, budget.usedPercent));
  const passed = budget.warningThreshold !== null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">
          {t('settings.budgetAlerts.usedPercent', { percent: used })}
        </span>
        <span className="text-xs opacity-60">
          {t('settings.budgetAlerts.pointsLeft', { points: fmtNumber(budget.remaining) })}
        </span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={used}
        aria-label={t('settings.budgetAlerts.budgetUsed')}
        className="relative h-2.5 rounded-full bg-base-300"
      >
        <div
          className={cn(
            'h-full rounded-full',
            used >= 95 ? 'bg-error' : passed ? 'bg-warning' : 'bg-primary',
          )}
          // A share of the bar's width: no spacing-scale step matches an arbitrary percentage.
          style={{ width: `${used}%` }}
        />
        {percents.map((percent) => (
          <span
            key={percent}
            title={t('settings.budgetAlerts.alertAt', { percent })}
            className="absolute -top-1 h-4.5 w-0.5 rounded-full bg-base-content/60"
            // At the percentage along the bar, for the same reason as the fill.
            style={{ left: `${percent}%` }}
          />
        ))}
      </div>
      {percents.length > 0 && (
        <p className="text-xs opacity-60">
          {t('settings.budgetAlerts.marksAre', {
            marks: percents.map((percent) => `${percent}%`).join(', '),
          })}
        </p>
      )}
    </div>
  );
}

/** Earns the budget couldn't cover, and the top-up (and cap raise) that sends them all. */
export function AwaitingEarns({ budget }: { budget: Budget }) {
  const waiting = budget.awaiting;
  if (!waiting || waiting.earns === 0) return null;
  return (
    <div role="alert" className="alert alert-error alert-soft items-start text-sm">
      <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="font-medium">
          {t('settings.budgetAlerts.earnsWaiting', {
            count: waiting.earns,
            n: fmtNumber(waiting.earns),
            points: fmtNumber(waiting.points),
          })}
        </p>
        <p>
          {waiting.capRaiseNeeded > 0
            ? t('settings.budgetAlerts.raiseCapFirst', {
                cap: fmtNumber(waiting.capRaiseNeeded),
                topUp: fmtNumber(waiting.topUpNeeded),
              })
            : t('settings.budgetAlerts.topUpAtLeast', { topUp: fmtNumber(waiting.topUpNeeded) })}
        </p>
        {waiting.oldestExpiresAt && (
          <p className="text-xs opacity-80">
            {t('settings.budgetAlerts.oldestFailsAt', {
              when: fmtDateTime(waiting.oldestExpiresAt),
            })}
          </p>
        )}
      </div>
    </div>
  );
}

/** A number field shown under its switch while the alert is on. */
function NumberField({
  label,
  hint,
  value,
  error,
  unit,
  onChange,
  readOnly,
}: {
  label: string;
  hint: string;
  value: string;
  error?: string;
  unit: string;
  onChange: (value: string) => void;
  readOnly: boolean;
}) {
  return (
    <div className="ml-4 border-l border-base-300 pl-4">
      <FormField label={label} hint={hint} error={error} className="sm:max-w-xs">
        <div className="flex items-center gap-2">
          <TextInput
            value={value}
            inputMode="numeric"
            disabled={readOnly}
            invalid={!!error}
            onChange={(event) => onChange(event.target.value)}
          />
          <span className="shrink-0 text-sm opacity-70">{unit}</span>
        </div>
      </FormField>
    </div>
  );
}

/**
 * Budget alerts (Settings, Program): when OctaP warns the Owner about the points budget, in the
 * console's notifications, by email to every Owner, and to webhooks. Owners change them; Business
 * Developers see them read-only. Every change goes to the audit log.
 */
export function BudgetAlertsCard({
  owner,
  withMeter = true,
}: {
  owner: boolean;
  /** Off where the page already shows the budget's meter and waiting earns above the form. */
  withMeter?: boolean;
}) {
  const alerts = useBudgetAlerts();
  const budget = useIssuanceBudget();
  if (alerts.isPending)
    return <Loader label={t('settings.budgetAlerts.loading')} block className="min-h-40" />;
  if (alerts.isError) return <ErrorState error={alerts.error} onRetry={() => alerts.refetch()} />;
  return (
    <BudgetAlertsForm
      key={alerts.data.updatedAt ?? 'defaults'}
      saved={alerts.data}
      owner={owner}
      budget={withMeter ? budget.data : undefined}
    />
  );
}

function BudgetAlertsForm({
  saved,
  owner,
  budget,
}: {
  saved: BudgetAlerts;
  owner: boolean;
  budget?: Budget;
}) {
  const save = useSaveBudgetAlerts();
  const [draft, setDraft] = useState(() => toDraft(saved));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const set = (change: Partial<BudgetAlertsDraft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setErrors({});
  };
  const readOnly = !owner;

  return (
    <SettingsForm
      readOnly={readOnly}
      dirty={isDirty(draft, saved)}
      busy={save.isPending}
      savedAt={savedAt}
      submitLabel={t('settings.budgetAlerts.save')}
      note={t('settings.budgetAlerts.auditedNote')}
      onCancel={() => {
        setDraft(toDraft(saved));
        setErrors({});
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const result = fromDraft(draft);
        if (!result.settings) return setErrors(result.errors);
        save.mutate(result.settings, { onSuccess: () => setSavedAt(Date.now()) });
      }}
    >
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t('settings.budgetAlerts.title')}</h2>
        <p className="text-sm opacity-70">
          {readOnly ? t('settings.budgetAlerts.introReadOnly') : t('settings.budgetAlerts.intro')}
        </p>
      </header>

      {budget && (
        <>
          <BudgetMeter budget={budget} percents={saved.usedPercents} />
          <AwaitingEarns budget={budget} />
        </>
      )}

      <FormField
        label={t('settings.budgetAlerts.percentsLabel')}
        hint={t('settings.budgetAlerts.percentsHint', {
          count: ALERT_LIMITS.percents.count,
          min: ALERT_LIMITS.percents.min,
          max: ALERT_LIMITS.percents.max,
        })}
        error={errors.percents}
        className="sm:max-w-sm"
      >
        <TextInput
          value={draft.percents}
          placeholder="80, 95"
          disabled={readOnly}
          invalid={!!errors.percents}
          onChange={(event) => set({ percents: event.target.value })}
        />
      </FormField>

      <div className="flex flex-col gap-3">
        <Switch
          label={t('settings.budgetAlerts.daysLeftLabel')}
          description={t('settings.budgetAlerts.daysLeftDescription')}
          checked={draft.daysOn}
          disabled={readOnly}
          onCheckedChange={(daysOn) => set({ daysOn })}
        />
        {draft.daysOn && (
          <NumberField
            label={t('settings.budgetAlerts.daysLeftField')}
            hint={t('settings.budgetAlerts.rangeHint', ALERT_LIMITS.daysLeft)}
            unit={t('settings.budgetAlerts.days')}
            value={draft.days}
            error={errors.days}
            readOnly={readOnly}
            onChange={(days) => set({ days })}
          />
        )}

        <Switch
          label={t('settings.budgetAlerts.dailyLabel')}
          description={t('settings.budgetAlerts.dailyDescription')}
          checked={draft.dailyOn}
          disabled={readOnly}
          onCheckedChange={(dailyOn) => set({ dailyOn })}
        />
        {draft.dailyOn && (
          <NumberField
            label={t('settings.budgetAlerts.dailyField')}
            hint={t('settings.budgetAlerts.dailyHint')}
            unit={t('settings.budgetAlerts.points')}
            value={draft.daily}
            error={errors.daily}
            readOnly={readOnly}
            onChange={(daily) => set({ daily })}
          />
        )}

        <Switch
          label={t('settings.budgetAlerts.quietLabel')}
          description={t('settings.budgetAlerts.quietDescription')}
          checked={draft.quietOn}
          disabled={readOnly}
          onCheckedChange={(quietOn) => set({ quietOn })}
        />
        {draft.quietOn && (
          <NumberField
            label={t('settings.budgetAlerts.quietField')}
            hint={t('settings.budgetAlerts.rangeHint', ALERT_LIMITS.quietHours)}
            unit={t('settings.budgetAlerts.hours')}
            value={draft.quiet}
            error={errors.quiet}
            readOnly={readOnly}
            onChange={(quiet) => set({ quiet })}
          />
        )}
      </div>

      <div className="border-t border-base-300 pt-4">
        <Switch
          label={t('settings.budgetAlerts.emailLabel')}
          description={t('settings.budgetAlerts.emailDescription')}
          checked={draft.email}
          disabled={readOnly}
          onCheckedChange={(email) => set({ email })}
        />
      </div>
    </SettingsForm>
  );
}

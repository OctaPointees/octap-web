import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Warning } from 'phosphor-react';
import {
  EARN_BPS_CHOICES,
  formatVnd,
  MONTH_MS,
  NOTICE_DAYS,
  POINT_EXPIRY_MONTH_CHOICES,
  POINT_EXPIRY_MONTHS,
  POINT_VALUE_VND_CHOICES,
} from '@octap/contracts';
import { Button } from '@octap/shared/components';
import { FormField, TextInput } from '@/components/shared/Controls';
import { Card } from '@/components/shared/Display';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber } from '@/utils/format';
import {
  daysOfPoints,
  draftFromRequest,
  earnExample,
  EMPTY_DRAFT,
  FLAG_REASON_MAX,
  NEVER,
  percentFromBps,
  setupFlags,
  setupNumbers,
  setupRequest,
  setupSummary,
  SETUP_STEPS,
  STEP_LABELS,
  stepProblems,
  stepReady,
  suggestedScale,
  type ChangeRequest,
  type SetupDraft,
  type SetupStep,
} from '../domain/program';
import { useProposeProgramChange } from '../hooks/useProgramRequests';
import { t } from '@octap/shared/i18n';

/** A text field with its unit after it. */
function UnitInput({
  value,
  onChange,
  unit,
  placeholder,
  inputMode = 'numeric',
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  unit: string;
  placeholder?: string;
  inputMode?: 'numeric' | 'decimal';
  label?: string;
}) {
  return (
    <label className="input w-full">
      <TextInput
        className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
        inputMode={inputMode}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="opacity-60">{unit}</span>
    </label>
  );
}

/** Quick picks for a number; the field beside them takes any other. */
function Picks<T extends string>({
  options,
  value,
  onPick,
}: {
  options: { value: T; label: string }[];
  value: string;
  onPick: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          className={cn(
            'btn btn-sm',
            value === option.value ? 'btn-primary' : 'btn-outline border-base-300',
          )}
          onClick={() => onPick(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A number outside the usual band: what it is, and the Owner's reason, which the reviewer reads. */
function FlagReason({
  message,
  value,
  onChange,
}: {
  message: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-box border border-warning/40 bg-warning/10 p-3 text-sm">
      <p className="flex items-start gap-2 font-medium">
        <Warning size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden />
        {message}.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-xs opacity-75">
          {t('settings.programSetupWizard.reasonRequiredOctapReadsIt')}
        </span>
        <textarea
          className="textarea w-full"
          rows={2}
          maxLength={FLAG_REASON_MAX}
          placeholder={t('settings.programSetupWizard.forExampleLaunchMonthOnlyBack')}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}

function Problems({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul role="alert" className="flex flex-col gap-1 text-sm text-error">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** One line under a field that reads its number in money. */
function Example({ children }: { children: ReactNode }) {
  return <p className="rounded-box bg-base-200 px-3 py-2 text-sm">{children}</p>;
}

/**
 * The Owner sets up the program in four steps (program-setup plan §4.2): what a point is worth and
 * the % back, how long points last and the notice for changes, the expected scale with the budget
 * and cap it suggests, then the summary the System Admin will read. A number outside the usual band
 * is allowed with a reason. After a rejection it starts from the rejected request, with the System
 * Admin's message on top.
 */
export function ProgramSetupWizard({ rejected }: { rejected?: ChangeRequest }) {
  const propose = useProposeProgramChange();
  const [draft, setDraft] = useState<SetupDraft>(() =>
    rejected ? draftFromRequest(rejected.payload) : EMPTY_DRAFT,
  );
  const [at, setAt] = useState(0);
  // The day the example counts from, fixed for the wizard's life.
  const [today] = useState(() => Date.now());
  // Problems show once the Owner tries to go on, not while they type.
  const [tried, setTried] = useState(false);
  const step: SetupStep = SETUP_STEPS[at];
  const numbers = setupNumbers(draft);
  const flags = setupFlags(numbers);
  const suggestion = suggestedScale(
    numbers.expectedMonthlySales,
    numbers.earnBps,
    numbers.pointValueVnd,
  );
  const set = (changes: Partial<SetupDraft>) => setDraft((now) => ({ ...now, ...changes }));
  const setReason = (code: string, reason: string) =>
    setDraft((now) => ({ ...now, reasons: { ...now.reasons, [code]: reason } }));
  const flagsHere = flags.filter((flag) => step === 'review' || flag.step === step);
  const problems = step === 'review' ? [] : stepProblems(step, numbers);

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (!stepReady(step, draft)) return setTried(true);
    setTried(false);
    if (step !== 'review') return setAt(at + 1);
    propose.mutate(setupRequest(draft));
  };

  const example = earnExample(numbers);
  const expiresOn =
    numbers.expiryMonths === undefined || numbers.expiryMonths === null
      ? null
      : new Date(today + numbers.expiryMonths * MONTH_MS).toISOString();
  const budgetDays = daysOfPoints(numbers.totalBudget, numbers);
  const capDays = daysOfPoints(numbers.budgetCap, numbers);

  return (
    <Card>
      <form className="flex flex-col gap-5" onSubmit={next} noValidate>
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="font-semibold">{t('settings.programSetupWizard.setYourPointsRules')}</h3>
            <p className="mt-1 text-sm opacity-65">
              {t('settings.programSetupWizard.fourStepsOctapReviewsThemThen')}
            </p>
          </div>
          {rejected && (
            <p role="status" className="alert alert-error alert-soft text-sm">
              <Warning size={16} className="shrink-0" aria-hidden />
              <span>
                {t('settings.programSetupWizard.octapAskedForChanges')}
                {rejected.reviewReason ? <>: &ldquo;{rejected.reviewReason}&rdquo;</> : '.'}{' '}
                {t('settings.programSetupWizard.changeWhatWasAskedAndSend')}
              </span>
            </p>
          )}
          <ul
            className="steps steps-horizontal w-full text-xs"
            aria-label={t('settings.programSetupWizard.setUpSteps')}
          >
            {SETUP_STEPS.map((each, index) => (
              <li
                key={each}
                className={cn('step', index <= at && 'step-primary')}
                aria-current={index === at ? 'step' : undefined}
              >
                {STEP_LABELS[each]}
              </li>
            ))}
          </ul>
        </div>

        {step === 'points' && (
          <div className="flex flex-col gap-5">
            <FormField
              label={t('settings.programSetupWizard.whatIs1PointWorth')}
              hint={t('settings.programSetupWizard.whatAMemberGetsOffA')}
            >
              <div className="flex flex-col gap-2">
                <Picks
                  options={POINT_VALUE_VND_CHOICES.map((vnd) => ({
                    value: String(vnd),
                    label: formatVnd(vnd),
                  }))}
                  value={draft.pointValue.replace(/,/g, '')}
                  onPick={(pointValue) => set({ pointValue })}
                />
                <UnitInput
                  label={t('settings.programSetupWizard.pointValue')}
                  unit="₫"
                  value={draft.pointValue}
                  onChange={(pointValue) => set({ pointValue })}
                />
              </div>
            </FormField>
            <FormField
              label={t('settings.programSetupWizard.back2')}
              hint={t('settings.programSetupWizard.ofEachPurchaseGivenBackAs')}
            >
              <div className="flex flex-col gap-2">
                <Picks
                  options={EARN_BPS_CHOICES.map((bps) => ({
                    value: percentFromBps(bps).replace('%', ''),
                    label: percentFromBps(bps),
                  }))}
                  value={draft.percent.trim()}
                  onPick={(percent) => set({ percent })}
                />
                <UnitInput
                  label={t('settings.programSetupWizard.back2')}
                  unit="%"
                  inputMode="decimal"
                  placeholder="3"
                  value={draft.percent}
                  onChange={(percent) => set({ percent })}
                />
              </div>
            </FormField>
            {example && (
              <Example>
                {t('settings.programSetupWizard.aValuePurchaseEarns', {
                  value: formatVnd(100_000),
                })}{' '}
                <b>
                  {t('settings.programSetupWizard.pointsPoints', {
                    points: fmtNumber(example.points),
                  })}
                </b>
                {t('settings.programSetupWizard.worth')} <b>{formatVnd(example.worth)}</b>{' '}
                {t('settings.programSetupWizard.offALaterPurchase')}
              </Example>
            )}
          </div>
        )}

        {step === 'expiry' && (
          <div className="flex flex-col gap-5">
            <FormField
              label={t('settings.programSetupWizard.pointsLast')}
              hint={t('settings.programSetupWizard.minToMaxMonthsOrNever', {
                min: POINT_EXPIRY_MONTHS.min,
                max: POINT_EXPIRY_MONTHS.max,
              })}
            >
              <div className="flex flex-col gap-2">
                <Picks
                  options={[
                    ...POINT_EXPIRY_MONTH_CHOICES.map((months) => ({
                      value: String(months),
                      label: t('settings.programSetupWizard.monthsN', { n: months }),
                    })),
                    { value: NEVER, label: t('settings.programSetupWizard.neverExpire') },
                  ]}
                  value={draft.expiry.trim()}
                  onPick={(expiry) => set({ expiry })}
                />
                {draft.expiry !== NEVER && (
                  <UnitInput
                    label={t('settings.programSetupWizard.monthsPointsLast')}
                    unit="months"
                    value={draft.expiry}
                    onChange={(expiry) => set({ expiry })}
                  />
                )}
              </div>
            </FormField>
            {numbers.expiryMonths === null ? (
              <Example>{t('settings.programSetupWizard.pointsNeverExpire')}</Example>
            ) : (
              expiresOn && (
                <Example>
                  {t('settings.programSetupWizard.pointsEarnedTodayExpireOn')}{' '}
                  <b>{fmtDate(expiresOn)}</b>.
                </Example>
              )
            )}
            <FormField
              label={t('settings.programSetupWizard.noticeForChanges')}
              hint={t('settings.programSetupWizard.minToMaxDaysAChange', {
                min: NOTICE_DAYS.min,
                max: NOTICE_DAYS.max,
              })}
            >
              <UnitInput
                label={t('settings.programSetupWizard.noticeForChanges')}
                unit="days"
                value={draft.noticeDays}
                onChange={(noticeDays) => set({ noticeDays })}
              />
            </FormField>
          </div>
        )}

        {step === 'scale' && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                label={t('settings.programSetupWizard.memberOrdersAMonth')}
                hint={t('settings.programSetupWizard.onlyMembersEarnPoints')}
              >
                <UnitInput
                  label={t('settings.programSetupWizard.memberOrdersAMonth')}
                  unit="orders"
                  placeholder="2,000"
                  value={draft.orders}
                  onChange={(orders) => set({ orders })}
                />
              </FormField>
              <FormField label={t('settings.programSetupWizard.averageOrder')}>
                <UnitInput
                  label={t('settings.programSetupWizard.averageOrder')}
                  unit="₫"
                  placeholder="100,000"
                  value={draft.averageOrder}
                  onChange={(averageOrder) => set({ averageOrder })}
                />
              </FormField>
            </div>
            {numbers.expectedMonthlySales !== undefined && suggestion && (
              <Example>
                {t('settings.programSetupWizard.expectedmonthlysalesOfMemberPurchasesAMo', {
                  expectedMonthlySales: formatVnd(numbers.expectedMonthlySales),
                })}
                <b>
                  {t('settings.programSetupWizard.totalbudgetPoints', {
                    totalBudget: fmtNumber(suggestion.totalBudget),
                  })}
                </b>{' '}
                {t('settings.programSetupWizard.aMonth')}
              </Example>
            )}
            <p className="text-sm opacity-70">
              {t('settings.programSetupWizard.suggestedABudgetOfAboutOne')}
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                label={t('settings.programSetupWizard.budget')}
                hint={
                  budgetDays !== null
                    ? t('settings.programSetupWizard.budgetdaysDaysOfPoints', {
                        budgetDays: fmtNumber(budgetDays),
                      })
                    : undefined
                }
              >
                <UnitInput
                  label={t('settings.programSetupWizard.budget')}
                  unit="points"
                  value={draft.budget || (suggestion ? fmtNumber(suggestion.totalBudget) : '')}
                  onChange={(budget) => set({ budget })}
                />
              </FormField>
              <FormField
                label={t('settings.programSetupWizard.budgetCap')}
                hint={
                  capDays !== null
                    ? t('settings.programSetupWizard.capdaysDaysOfPoints', {
                        capDays: fmtNumber(capDays),
                      })
                    : undefined
                }
              >
                <UnitInput
                  label={t('settings.programSetupWizard.budgetCap')}
                  unit="points"
                  value={draft.cap || (suggestion ? fmtNumber(suggestion.budgetCap) : '')}
                  onChange={(cap) => set({ cap })}
                />
              </FormField>
            </div>
          </div>
        )}

        {step === 'review' && (
          <div className="flex flex-col gap-3">
            <p className="text-sm opacity-70">
              {t('settings.programSetupWizard.whatMembersGetAsOctapWill')}
            </p>
            <ul className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-200/60 p-4 text-sm">
              {setupSummary(numbers).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {flagsHere.map((flag) => (
          <FlagReason
            key={flag.code}
            message={flag.message}
            value={draft.reasons[flag.code] ?? ''}
            onChange={(reason) => setReason(flag.code, reason)}
          />
        ))}
        {tried && (
          <Problems
            items={[
              ...problems,
              ...(flagsHere.some((flag) => !draft.reasons[flag.code]?.trim())
                ? [t('settings.programSetupWizard.addAReasonForEachFlag')]
                : []),
            ]}
          />
        )}

        <div className="flex items-center justify-between gap-2 border-t border-base-300 pt-4">
          {at > 0 ? (
            <Button
              className="btn-ghost"
              icon={ArrowLeft}
              disabled={propose.isPending}
              onClick={() => {
                setTried(false);
                setAt(at - 1);
              }}
            >
              {t('settings.programSetupWizard.back')}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" className="btn-primary" loading={propose.isPending}>
            {step === 'review' ? (
              t('settings.programSetupWizard.sendForReview')
            ) : (
              <>
                {t('settings.programSetupWizard.next')} <ArrowRight size={16} aria-hidden />
              </>
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}

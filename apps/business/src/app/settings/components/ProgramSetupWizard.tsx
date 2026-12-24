import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CalendarBlank,
  Check,
  ChartBar,
  Info,
  Medal,
  MegaphoneSimple,
  Tag,
  Wallet,
  Warning,
  type Icon,
} from 'phosphor-react';
import {
  EARN_BPS_CHOICES,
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
import { countOf } from '@/utils/count';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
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
  type SetupNumbers,
  type SetupStep,
} from '../domain/program';
import { useProposeProgramChange } from '../hooks/useProgramRequests';
import { ConfirmSlugField } from './ConfirmSlugField';
import { t } from '@octap/shared/i18n';
import { reviewReasonText } from '../domain/reviewReason';
import { Trans } from '@octap/shared/language';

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

/**
 * Quick picks with the field for any other number: stacked in a narrow card, side by side once the
 * card has room: the field on the left, the picks on the right in half the row (at most 24rem),
 * keeping their own size. That way the picks don't leave a wide empty row.
 */
const pickRow = 'flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-4';
/** The picks' side of the row; a field without picks keeps it empty, so every field lines up. */
const pickSide = 'flex shrink-0 flex-wrap gap-2 @2xl:order-last @2xl:w-1/2 @2xl:max-w-sm';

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
    <div className={pickSide}>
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

/**
 * An icon for each line of the summary. The lines are Core's own wording, the same text OctaP reads
 * with the request, so they are matched by how they start.
 */
const SUMMARY_ICONS: Array<[start: RegExp, icon: Icon]> = [
  [/^A member who spends/, Tag],
  [/back is higher than/, Warning],
  [/^Up to .* top membership level/, Medal],
  [/^Points /, CalendarBlank],
  [/^A change that gives/, MegaphoneSimple],
  [/^Starting budget/, Wallet],
  [/^Expected monthly sales/, ChartBar],
];
const summaryIcon = (line: string) =>
  SUMMARY_ICONS.find(([start]) => start.test(line))?.[1] ?? Info;

/**
 * Where the Owner is in the set-up: a bar over each step that fills as it is reached (green once
 * done, the brand colour for the current one), then its number, or a tick once done, and its name.
 */
function SetupSteps({ at }: { at: number }) {
  return (
    <ol className="grid grid-cols-4 gap-3" aria-label={t('settings.programSetupWizard.setUpSteps')}>
      {SETUP_STEPS.map((each, index) => {
        const done = index < at;
        const current = index === at;
        return (
          <li
            key={each}
            aria-current={current ? 'step' : undefined}
            className="flex min-w-0 flex-col gap-2.5"
          >
            <span className="h-1 overflow-hidden rounded-full bg-base-300">
              <span
                className={cn(
                  'block h-full origin-left scale-x-0 rounded-full transition-[scale,background-color] duration-500 ease-enter motion-reduce:transition-none',
                  done && 'scale-x-100 bg-success',
                  current && 'scale-x-100 bg-primary',
                )}
              />
            </span>
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-xs tabular-nums transition-colors duration-300',
                  done && 'bg-success/15 text-success',
                  current && 'bg-primary text-primary-content',
                  !done && !current && 'bg-base-200 opacity-75',
                )}
              >
                {done ? (
                  <Check
                    size={12}
                    weight="bold"
                    aria-hidden
                    className="animate-pop motion-reduce:animate-none"
                  />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  'truncate font-medium transition-colors duration-300',
                  current && 'text-primary',
                  !done && !current && 'opacity-60',
                )}
              >
                {STEP_LABELS[each]}
                {done && <span className="sr-only"> {t('settings.programSetupWizard.done')}</span>}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * What the Owner has chosen so far, beside the steps on a wide screen: every number of the set-up in
 * one place, a dash until it is chosen, so no step has to be opened again to check one.
 */
function SoFar({ numbers }: { numbers: SetupNumbers }) {
  const dash = '—';
  const rows: [string, string][] = [
    [
      t('settings.programSetupWizard.pointValue'),
      numbers.pointValueVnd === undefined ? dash : fmtVnd(numbers.pointValueVnd),
    ],
    [
      t('settings.programSetupWizard.back2'),
      numbers.earnBps === undefined ? dash : percentFromBps(numbers.earnBps),
    ],
    [
      t('settings.programSetupWizard.pointsLast'),
      numbers.expiryMonths === undefined
        ? dash
        : numbers.expiryMonths === null
          ? t('settings.programSetupWizard.neverExpire')
          : countOf(numbers.expiryMonths, 'month'),
    ],
    [
      t('settings.programSetupWizard.noticeForChanges'),
      numbers.noticeDays === undefined ? dash : countOf(numbers.noticeDays, 'day'),
    ],
    [
      t('settings.programSetupWizard.budget'),
      numbers.totalBudget === undefined ? dash : countOf(numbers.totalBudget, 'point'),
    ],
    [
      t('settings.programSetupWizard.budgetCap'),
      numbers.budgetCap === undefined ? dash : countOf(numbers.budgetCap, 'point'),
    ],
  ];
  return (
    <Card dense title={t('settings.programSetupWizard.yourRulesSoFar')} className="max-xl:hidden">
      <dl className="-my-1 divide-y divide-base-300 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="opacity-70">{label}</dt>
            <dd
              className={cn(
                'text-right font-semibold tabular-nums',
                value === dash && 'opacity-40',
              )}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** One line under a field that reads its number in money. */
function Example({ children }: { children: ReactNode }) {
  return <p className="rounded-box bg-base-200 px-3 py-2 text-sm">{children}</p>;
}

/**
 * The Owner sets up the program in four steps (program-setup plan §4.2): what a point is worth and
 * the % back, how long points last and the notice for changes, the expected scale with the budget
 * and cap it suggests, then the summary. A number outside the usual band is allowed with a reason.
 * The set-up applies without review once the Owner types the organization's slug, as every rule
 * change does. A set-up sent before that could still be rejected by a System Admin: the wizard then
 * starts from the rejected request, with their message on top.
 */
export function ProgramSetupWizard({ rejected, slug }: { rejected?: ChangeRequest; slug: string }) {
  const rejectedReason = rejected ? reviewReasonText(rejected) : null;
  const propose = useProposeProgramChange();
  const [draft, setDraft] = useState<SetupDraft>(() =>
    rejected ? draftFromRequest(rejected.payload) : EMPTY_DRAFT,
  );
  const [at, setAt] = useState(0);
  // Which way the last move went, so the next step comes in from that side.
  const [back, setBack] = useState(false);
  // The day the example counts from, fixed for the wizard's life.
  const [today] = useState(() => Date.now());
  // Problems show once the Owner tries to go on, not while they type.
  const [tried, setTried] = useState(false);
  // The organization's slug, typed exactly on the last step: the set-up applies without review.
  const [confirmation, setConfirmation] = useState('');
  const step: SetupStep = SETUP_STEPS[at];
  const numbers = setupNumbers(draft);
  const flags = setupFlags(numbers);
  const suggestion = suggestedScale(
    numbers.expectedMonthlySales,
    numbers.earnBps,
    numbers.pointValueVnd,
  );
  // The budget fields already hold the suggestion, so there is nothing to apply.
  const suggestionInUse =
    !!suggestion &&
    numbers.totalBudget === suggestion.totalBudget &&
    numbers.budgetCap === suggestion.budgetCap;
  const set = (changes: Partial<SetupDraft>) => setDraft((now) => ({ ...now, ...changes }));
  const setReason = (code: string, reason: string) =>
    setDraft((now) => ({ ...now, reasons: { ...now.reasons, [code]: reason } }));
  const flagsHere = flags.filter((flag) => step === 'review' || flag.step === step);
  const problems = step === 'review' ? [] : stepProblems(step, numbers);

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (!stepReady(step, draft)) return setTried(true);
    setTried(false);
    setBack(false);
    if (step !== 'review') return setAt(at + 1);
    if (confirmation !== slug) return setTried(true);
    propose.mutate({ ...setupRequest(draft), confirmation });
  };

  const example = earnExample(numbers);
  const expiresOn =
    numbers.expiryMonths === undefined || numbers.expiryMonths === null
      ? null
      : new Date(today + numbers.expiryMonths * MONTH_MS).toISOString();
  const budgetDays = daysOfPoints(numbers.totalBudget, numbers);
  const capDays = daysOfPoints(numbers.budgetCap, numbers);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <form className="@container flex flex-col gap-5" onSubmit={next} noValidate>
          <div className="flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold tracking-tight">
                  {t('settings.programSetupWizard.setYourPointsRules')}
                </h3>
                <p className="opacity-70">
                  {t('settings.programSetupWizard.fourStepsThenItGoesLive')}
                </p>
              </div>
              <span className="badge shrink-0 rounded-full border-0 bg-base-200 px-3 py-3.5 text-sm font-semibold">
                {t('settings.programSetupWizard.stepValueOfLength', {
                  value: at + 1,
                  length: SETUP_STEPS.length,
                })}
              </span>
            </div>
            {rejected && (
              <p role="status" className="alert alert-error alert-soft text-sm">
                <Warning size={16} className="shrink-0" aria-hidden />
                <span>
                  {t('settings.programSetupWizard.octapAskedForChanges')}
                  {rejectedReason ? <>: &ldquo;{rejectedReason}&rdquo;</> : '.'}{' '}
                  {t('settings.programSetupWizard.changeWhatWasAskedAndSend')}
                </span>
              </p>
            )}
            <SetupSteps at={at} />
          </div>

          <div
            key={step}
            className={cn(
              'mt-4 flex flex-col gap-5 motion-reduce:animate-none',
              back ? 'animate-step-back' : 'animate-step-forward',
            )}
          >
            {step === 'points' && (
              <div className="flex flex-col gap-5">
                <FormField
                  label={t('settings.programSetupWizard.whatIs1PointWorth')}
                  hint={t('settings.programSetupWizard.whatAMemberGetsOffA')}
                >
                  <div className={pickRow}>
                    <Picks
                      options={POINT_VALUE_VND_CHOICES.map((vnd) => ({
                        value: String(vnd),
                        label: fmtVnd(vnd),
                      }))}
                      value={draft.pointValue.replace(/[.,\s]/g, '')}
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
                  <div className={pickRow}>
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
                    <Trans
                      i18nKey="settings.programSetupWizard.earnExample"
                      values={{
                        purchase: fmtVnd(100_000),
                        points: fmtNumber(example.points),
                        worth: fmtVnd(example.worth),
                      }}
                      components={{ b: <b /> }}
                    />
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
                  <div className={pickRow}>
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
                        unit={t('settings.programSetupWizard.unitMonths')}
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
                      <Trans
                        i18nKey="settings.programSetupWizard.expiresOnExample"
                        values={{ date: fmtDate(expiresOn) }}
                        components={{ b: <b /> }}
                      />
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
                  <div className={pickRow}>
                    <UnitInput
                      label={t('settings.programSetupWizard.noticeForChanges')}
                      unit={t('settings.programSetupWizard.unitDays')}
                      value={draft.noticeDays}
                      onChange={(noticeDays) => set({ noticeDays })}
                    />
                    <div aria-hidden className={cn(pickSide, 'max-@2xl:hidden')} />
                  </div>
                </FormField>
              </div>
            )}

            {step === 'scale' && (
              <div className="flex flex-col gap-6">
                <section
                  aria-labelledby="budget-estimate"
                  className="flex flex-col gap-4 rounded-box border border-dashed border-info/40 bg-info/5 p-4"
                >
                  <div className="flex items-start gap-3">
                    <Calculator size={20} className="mt-0.5 shrink-0 text-info" aria-hidden />
                    <div>
                      <h4 id="budget-estimate" className="font-semibold">
                        {t('settings.programSetupWizard.estimateYourBudget')}
                      </h4>
                      <p className="text-sm opacity-70">
                        {t('settings.programSetupWizard.estimateHelp')}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      label={t('settings.programSetupWizard.memberOrdersAMonth')}
                      hint={t('settings.programSetupWizard.onlyMembersEarnPoints')}
                    >
                      <UnitInput
                        label={t('settings.programSetupWizard.memberOrdersAMonth')}
                        unit={t('settings.programSetupWizard.unitOrders')}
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
                    <div className="flex flex-col gap-3 rounded-box bg-base-100 p-3 text-sm @2xl:flex-row @2xl:items-center @2xl:justify-between">
                      <div className="flex flex-col gap-1">
                        <p>
                          <Trans
                            i18nKey="settings.programSetupWizard.budgetExample"
                            values={{
                              sales: fmtVnd(numbers.expectedMonthlySales),
                              points: fmtNumber(suggestion.totalBudget),
                            }}
                            components={{ b: <b /> }}
                          />
                        </p>
                        <p>
                          <Trans
                            i18nKey="settings.programSetupWizard.suggestedBudgetAndCap"
                            values={{
                              budget: fmtNumber(suggestion.totalBudget),
                              cap: fmtNumber(suggestion.budgetCap),
                            }}
                            components={{ b: <b /> }}
                          />
                        </p>
                      </div>
                      {suggestionInUse ? (
                        <span className="flex shrink-0 items-center gap-1.5 font-medium text-success">
                          <Check size={16} weight="bold" aria-hidden />
                          {t('settings.programSetupWizard.suggestionInUse')}
                        </span>
                      ) : (
                        <Button
                          type="button"
                          className="btn-sm btn-info btn-soft shrink-0"
                          onClick={() =>
                            set({
                              budget: fmtNumber(suggestion.totalBudget),
                              cap: fmtNumber(suggestion.budgetCap),
                            })
                          }
                        >
                          {t('settings.programSetupWizard.useTheseNumbers')}
                        </Button>
                      )}
                    </div>
                  )}
                </section>
                <section
                  aria-labelledby="your-budget"
                  className="flex flex-col gap-4 rounded-box border border-primary/30 border-l-4 border-l-primary p-4"
                >
                  <div className="flex items-start gap-3">
                    <Wallet size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <h4 id="your-budget" className="font-semibold">
                        {t('settings.programSetupWizard.yourBudget')}
                      </h4>
                      <p className="text-sm opacity-70">
                        {t('settings.programSetupWizard.yourBudgetHelp')}
                      </p>
                    </div>
                  </div>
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
                        unit={t('settings.programSetupWizard.unitPoints')}
                        value={draft.budget}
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
                        unit={t('settings.programSetupWizard.unitPoints')}
                        value={draft.cap}
                        onChange={(cap) => set({ cap })}
                      />
                    </FormField>
                  </div>
                </section>
              </div>
            )}

            {step === 'review' && (
              <section className="flex flex-col gap-4" aria-labelledby="program-summary">
                <div>
                  <h4 id="program-summary" className="text-lg font-semibold">
                    {t('settings.programSetupWizard.whatMembersGetAsOctapWill2')}
                  </h4>
                  <p className="mt-1 text-sm opacity-65">
                    {t('settings.programSetupWizard.checkEveryRuleItAppliesAtOnce')}
                  </p>
                </div>
                <ul className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-200/40 text-sm">
                  {setupSummary(numbers).map((line) => {
                    const LineIcon = summaryIcon(line);
                    return (
                      <li key={line} className="flex items-start gap-3 px-4 py-3.5">
                        <LineIcon size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                        <span>{line}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>

          {flagsHere.map((flag) => (
            <FlagReason
              key={flag.code}
              message={flag.message}
              value={draft.reasons[flag.code] ?? ''}
              onChange={(reason) => setReason(flag.code, reason)}
            />
          ))}
          {step === 'review' && (
            <ConfirmSlugField slug={slug} value={confirmation} onChange={setConfirmation} />
          )}
          {tried && (
            <Problems
              items={[
                ...problems,
                ...(flagsHere.some((flag) => !draft.reasons[flag.code]?.trim())
                  ? [t('settings.programSetupWizard.addAReasonForEachFlag')]
                  : []),
                ...(step === 'review' && confirmation !== slug
                  ? [t('settings.programSettings.typeSlugExactlyToConfirm', { slug })]
                  : []),
              ]}
            />
          )}

          <div className="flex items-center justify-between gap-2 border-t border-base-300 pt-4">
            {at > 0 ? (
              <Button
                className="btn-ghost"
                disabled={propose.isPending}
                onClick={() => {
                  setTried(false);
                  setBack(true);
                  setAt(at - 1);
                }}
              >
                {/* The arrow leads, pointing the way back, as Next's trails it. */}
                <span className="flex items-center gap-2">
                  <ArrowLeft size={16} aria-hidden /> {t('settings.programSetupWizard.back')}
                </span>
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" className="btn-primary" loading={propose.isPending}>
              {step === 'review' ? (
                t('settings.programSetupWizard.setUpTheProgram')
              ) : (
                <>
                  <span className="flex items-center gap-2">
                    {t('settings.programSetupWizard.next')} <ArrowRight size={16} aria-hidden />
                  </span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>
      <SoFar numbers={numbers} />
    </div>
  );
}

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowClockwise,
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  Coins,
  PencilSimple,
  Plus,
  Scales,
  Warning,
} from 'phosphor-react';
import type { ConsoleOrganizationsOrganizationResponse } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { useEvidenceLink } from '@octap/shared/evidence';
import { FormField, TextInput } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import { AwaitingEarns, BudgetAlertsCard, BudgetMeter } from './BudgetAlertsCard';
import { useBudgetAlerts } from '../hooks/useBudgetAlerts';
import { useIssuanceBudget } from '@/app/dashboard/hooks/useDashboardData';
import {
  announcedChanges,
  appliedWithoutReview,
  bpsFromPercent,
  earnRateProblem,
  rateInForce,
  valueInForce,
  capDirection,
  capFigures,
  daysUntilCap,
  monthsOfHeadroom,
  PACE_DAYS,
  refusalMessage,
  salesForPoints,
  suggestedCap,
  suggestedTopUp,
  SUGGESTED_CAP_MONTHS,
  canResend,
  isOpen,
  percentFromBps,
  pointsForPurchase,
  proposalPayload,
  REQUEST_TITLES,
  requestState,
  requestSummary,
  wholeNumber,
  type ChangeRequest,
  type ProgramRequestType,
  type RequestTone,
  type RuleKindRequest,
  type RuleRequestType,
} from '../domain/program';
import { CancelsNotice, RuleChangeDialog } from './RuleChangeDialog';
import { RulesVersions } from './RulesVersions';
import { ReviewReason } from './ReviewReason';
import { ProgramSetupWizard } from './ProgramSetupWizard';
import { ConfirmSlugField } from './ConfirmSlugField';
import { ReasonField } from './ReasonField';
import {
  useEarnPace,
  useProgramRequests,
  useProgramRules,
  useProposeProgramChange,
} from '../hooks/useProgramRequests';
import { t } from '@octap/shared/i18n';
import { appliedWithoutReviewText } from '@octap/shared/program-terms';
import { countOf } from '@/utils/count';

type Organization = ConsoleOrganizationsOrganizationResponse;

/** The purchase the earn-rate example uses. */
const EXAMPLE_PURCHASE = 100_000;

const TONE_CLASS: Record<RequestTone, string> = {
  waiting: 'text-warning',
  working: 'text-info',
  done: 'text-success',
  problem: 'text-error',
  muted: 'opacity-60',
};
const DOT_CLASS: Record<RequestTone, string> = {
  waiting: 'bg-warning',
  working: 'bg-info',
  done: 'bg-success',
  problem: 'bg-error',
  muted: 'bg-base-content/40',
};

/**
 * "A 100,000 ₫ purchase earns 1,500 points, worth 15,000 ₫ off", for a valid rate: counted on whole
 * point-values, as Core earns.
 */
function EarnExample({ bps, pointValueVnd }: { bps: number | null; pointValueVnd: number }) {
  if (bps === null) return null;
  const points = pointsForPurchase(EXAMPLE_PURCHASE, bps, pointValueVnd);
  return (
    <>
      {t('settings.programSettings.earnExample', {
        purchase: fmtVnd(EXAMPLE_PURCHASE),
        points: fmtNumber(points),
        worth: fmtVnd(points * pointValueVnd),
      })}
    </>
  );
}

/**
 * "≈ 120,000,000 ₫ of member purchases at a 1% earn rate": what a number of points means in sales, since Owners
 * think in sales and the budget is in points. Nothing at a 0% rate or without a figure.
 */
function SalesLine({
  points,
  bps,
  pointValueVnd,
}: {
  points: number | null;
  bps: number | null;
  pointValueVnd: number;
}) {
  if (points === null || bps === null) return null;
  const sales = salesForPoints(points, bps, pointValueVnd);
  if (sales === null) return null;
  return (
    <>
      {t('settings.programSettings.salesLine', {
        sales: fmtVnd(sales),
        rate: percentFromBps(bps),
      })}
    </>
  );
}

/** One term: its name, its value and what it means. */
function Term({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs opacity-60">{hint}</dd>}
    </div>
  );
}

type Dialog = 'EARN_RATE' | 'TOP_UP' | 'RAISE_CAP' | 'LOWER_CAP';

/**
 * One program change in a dialog: a new earn rate (applies once confirmed), a top-up (applies within
 * the cap), or a higher or lower cap (applies at once; Core asks for a code from the Owner's email,
 * through the shared email code dialog). While an earn-rate change is announced, the rate in force
 * cancels it; `cancelling` opens the dialog with that rate already in.
 */
function ChangeDialog({
  dialog,
  slug,
  announced,
  cancelling,
  currentBps,
  pointValueVnd,
  figures,
  remaining,
  pace,
  onClose,
}: {
  dialog: Dialog | null;
  slug: string;
  /** When the announced earn-rate change applies, if one is. */
  announced: string | undefined;
  cancelling: boolean;
  currentBps: number;
  /** What one point is worth now, in ₫: points and sales convert through it. */
  pointValueVnd: number;
  figures: ReturnType<typeof capFigures> | null;
  /** Points left in the budget now, from the chain. */
  remaining: number | null;
  /** Points earned a day lately, or null when unknown. */
  pace: number | null;
  onClose: () => void;
}) {
  const propose = useProposeProgramChange({ inlineErrors: true });
  const formId = useId();
  // Null until the Owner types: a higher cap starts from the suggestion.
  const [typed, setValue] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const kind = dialog ?? 'EARN_RATE';
  // A higher cap and a top-up start from a figure worked out from the real pace.
  const suggestion =
    kind === 'RAISE_CAP' && figures
      ? suggestedCap(figures, pace)
      : kind === 'TOP_UP' && figures
        ? suggestedTopUp(figures.headroom, pace)
        : null;
  const rate = kind === 'EARN_RATE';
  const inForce = rate && cancelling ? rateInForce(currentBps) : null;
  const value = typed ?? inForce ?? (suggestion ? fmtNumber(suggestion) : '');
  const confirmed = kind === 'EARN_RATE';
  const capChange = kind === 'RAISE_CAP' || kind === 'LOWER_CAP';
  const bps = rate ? bpsFromPercent(value) : null;
  const number = rate ? null : wholeNumber(value);
  const cancels = rate && !!announced && bps === currentBps;

  const copy: Record<
    Dialog,
    { title: string; description: string; label: string; submit: string }
  > = {
    EARN_RATE: {
      title: REQUEST_TITLES.UPDATE_EARN_RATE,
      description: t('settings.programSettings.nowCurrentbpsAppliesWithoutReviewOnce', {
        currentBps: percentFromBps(currentBps),
      }),
      label: t('settings.programSettings.newEarnRate'),
      submit: t('settings.programSettings.changeEarnRate'),
    },
    TOP_UP: {
      title: REQUEST_TITLES.BUDGET_TOP_UP,
      description: figures
        ? t('settings.programSettings.appliesWithoutReviewUpToHeadroom', {
            headroom: fmtNumber(figures.headroom),
            cap: fmtNumber(figures.cap),
          })
        : t('settings.programSettings.appliesWithoutReviewWithinTheBudget'),
      label: t('settings.programSettings.pointsToAdd'),
      submit: t('settings.programSettings.topUp'),
    },
    RAISE_CAP: {
      title: t('settings.programSettings.raiseTheBudgetCap'),
      description: figures
        ? t('settings.programSettings.nowCapPointsWithCode', {
            cap: fmtNumber(figures.cap),
          })
        : t('settings.programSettings.capChangeWithCode'),
      label: t('settings.programSettings.newBudgetCap'),
      submit: t('settings.programSettings.raiseTheCap'),
    },
    LOWER_CAP: {
      title: t('settings.programSettings.lowerTheBudgetCap'),
      description: figures
        ? t('settings.programSettings.nowCapFundedWithCode', {
            cap: fmtNumber(figures.cap),
            funded: fmtNumber(figures.funded),
          })
        : t('settings.programSettings.lowerCapWithCode'),
      label: t('settings.programSettings.newBudgetCap'),
      submit: t('settings.programSettings.lowerTheCap'),
    },
  };
  const text = copy[kind];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (rate) {
      const problem = earnRateProblem(bps, currentBps, !!announced);
      if (problem) return setError(problem);
    } else if (number === null)
      return setError(t('settings.programSettings.enterAWholeNumberOfPoints'));
    if (kind === 'TOP_UP' && figures && number! > figures.headroom)
      return setError(
        t('settings.programSettings.atMostHeadroomPointsFitUnder', {
          headroom: fmtNumber(figures.headroom),
        }),
      );
    if (kind === 'RAISE_CAP' && figures && capDirection(number!, figures) !== 'raise')
      return setError(
        t('settings.programSettings.enterMoreThanTheCurrentCap', {
          cap: fmtNumber(figures.cap),
        }),
      );
    if (kind === 'LOWER_CAP' && figures && capDirection(number!, figures) !== 'lower')
      return setError(
        t('settings.programSettings.enterLessThanCapAndAt', {
          cap: fmtNumber(figures.cap),
          funded: fmtNumber(figures.funded),
        }),
      );
    if (reason.trim().length < 3)
      return setError(t('settings.programSettings.addAReasonForTheRecord'));
    if (confirmed && confirmation !== slug)
      return setError(
        t('settings.programSettings.typeSlugExactlyToConfirm', {
          slug: slug,
        }),
      );
    setError('');
    propose.mutate(
      {
        requestType: rate
          ? 'UPDATE_EARN_RATE'
          : kind === 'TOP_UP'
            ? 'BUDGET_TOP_UP'
            : 'PROGRAM_CAP_CHANGE',
        reason: reason.trim(),
        payload: rate
          ? { earnBps: bps! }
          : kind === 'TOP_UP'
            ? { amount: number! }
            : { budgetCap: number! },
        ...(confirmed ? { confirmation } : {}),
      },
      { onSuccess: onClose },
    );
  };

  // Points members can still be given in all: what is left plus what can still be topped up.
  const available = figures && remaining !== null ? remaining + figures.headroom : null;
  // At a new rate the same member purchases earn points faster or slower, so the points still
  // available last fewer or more days.
  const daysAt = (atBps: number) =>
    available !== null && pace && currentBps > 0 && atBps > 0
      ? Math.floor(available / ((pace * atBps) / currentBps))
      : null;
  const hint: ReactNode = rate ? (
    <>
      <EarnExample bps={bps} pointValueVnd={pointValueVnd} />
      {bps !== null &&
        bps !== currentBps &&
        daysAt(bps) !== null &&
        daysAt(currentBps) !== null && (
          <>
            {' '}
            {t('settings.programSettings.daysAtNewRate', {
              available: fmtNumber(available!),
              days: fmtNumber(daysAt(bps)!),
              current: fmtNumber(daysAt(currentBps)!),
            })}
          </>
        )}
    </>
  ) : kind === 'TOP_UP' ? (
    <>
      {suggestion
        ? `${t('settings.programSettings.suggestTopUp', {
            days: PACE_DAYS,
            perDay: fmtNumber(Math.round(pace!)),
          })} `
        : ''}
      {figures &&
        `${t('settings.programSettings.upToFitUnderCap', { headroom: fmtNumber(figures.headroom) })} `}
      <SalesLine points={number} bps={currentBps} pointValueVnd={pointValueVnd} />
    </>
  ) : kind === 'RAISE_CAP' ? (
    <>
      {suggestion
        ? `${t('settings.programSettings.suggestCap', {
            funded: fmtNumber(figures!.funded),
            months: SUGGESTED_CAP_MONTHS,
            days: PACE_DAYS,
            perDay: fmtNumber(Math.round(pace!)),
          })} `
        : pace && figures
          ? `${t('settings.programSettings.capEnough', {
              days: PACE_DAYS,
              months: fmtNumber(monthsOfHeadroom(figures.headroom, pace)),
            })} `
          : `${t('settings.programSettings.noPace', { days: PACE_DAYS })} `}
      <SalesLine points={number} bps={currentBps} pointValueVnd={pointValueVnd} />
    </>
  ) : (
    <>
      {figures &&
        `${t('settings.programSettings.lowerCapHint', { funded: fmtNumber(figures.funded) })} `}
      <SalesLine points={number} bps={currentBps} pointValueVnd={pointValueVnd} />
    </>
  );

  return (
    <Modal
      open={!!dialog}
      onOpenChange={(next) => !next && !propose.isPending && onClose()}
      onExited={() => {
        setValue(null);
        propose.reset();
        setReason('');
        setConfirmation('');
        setError('');
      }}
      size="sm"
      title={text.title}
      description={text.description}
      footer={
        <>
          <Button className="btn-ghost" disabled={propose.isPending} onClick={onClose}>
            {t('settings.programSettings.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className={confirmed ? 'btn-warning' : 'btn-primary'}
            disabled={confirmed && confirmation !== slug}
            loading={propose.isPending}
          >
            {cancels ? t('settings.ruleChange.cancelTheChange') : text.submit}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        <FormField label={text.label} hint={hint}>
          <label className="input w-full">
            <TextInput
              className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
              inputMode={rate ? 'decimal' : 'numeric'}
              autoFocus
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <span className="opacity-60">{rate ? '%' : t('settings.programSettings.points')}</span>
          </label>
        </FormField>
        {capChange && (
          <p className="text-xs opacity-70">{t('settings.programSettings.capCodeHint')}</p>
        )}
        {cancels && <CancelsNotice date={announced!} />}
        <ReasonField value={reason} onChange={setReason} />
        {confirmed && (
          <ConfirmSlugField slug={slug} value={confirmation} onChange={setConfirmation} />
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        {propose.error && (
          <p role="alert" className="alert alert-error alert-soft text-sm">
            <Warning size={16} className="shrink-0" aria-hidden />
            {refusalMessage(propose.error)}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** The program's terms, and for the Owner the requests that change them. */
function Terms({
  program,
  slug,
  owner,
  open,
  history,
}: {
  program: NonNullable<Organization['program']>;
  slug: string;
  owner: boolean;
  open: (type: ProgramRequestType) => ChangeRequest | undefined;
  /** The program's requests, beside the rules over time once the program is live. */
  history: ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [ruleDialog, setRuleDialog] = useState<RuleRequestType | null>(null);
  // Whether the open dialog cancels an announced change. Kept after it closes, so it doesn't flicker.
  const [cancelling, setCancelling] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const settingUp = program.status !== 'ACTIVE';
  const alerts = useBudgetAlerts({ enabled: !settingUp });
  const rules = useProgramRules({ enabled: !settingUp });
  const announced = announcedChanges(rules.data?.upcoming ?? []);
  const budget = useIssuanceBudget({ enabled: !settingUp });
  const figures = budget.data ? capFigures(budget.data) : null;
  const pace = useEarnPace({ enabled: !settingUp });
  const daysLeft = budget.data
    ? daysUntilCap(budget.data.remaining, budget.data.topUpHeadroom, pace)
    : null;
  const headroomSales = figures
    ? salesForPoints(figures.headroom, program.earnBps, program.pointValueVnd)
    : null;
  const rateOpen = open('UPDATE_EARN_RATE');
  const topUpOpen = open('BUDGET_TOP_UP');
  // A cap change still being applied blocks another (409 on Core).
  const capOpen = open('PROGRAM_CAP_CHANGE');
  const { open: openEvidence } = useEvidenceLink();
  const change = (next: Dialog) => {
    setCancelling(false);
    setDialog(next);
  };
  const changeRule = (next: RuleRequestType) => {
    setCancelling(false);
    setRuleDialog(next);
  };
  const cancelChange = (type: RuleKindRequest) => {
    setCancelling(true);
    if (type === 'UPDATE_EARN_RATE') setDialog('EARN_RATE');
    else setRuleDialog(type);
  };
  // An earn-rate request still open blocks another; a rule set in days can't be sent back.
  const canCancel = (type: RuleKindRequest) =>
    valueInForce(type, program) !== null && !(type === 'UPDATE_EARN_RATE' && rateOpen);

  const changeButton = (label: string, onClick: () => void, disabled = false) =>
    owner && !settingUp ? (
      <Button
        className="btn-ghost btn-xs -ml-2"
        icon={PencilSimple}
        disabled={disabled}
        onClick={onClick}
      >
        {label}
      </Button>
    ) : undefined;

  return (
    <>
      {settingUp && (
        <p role="status" className="alert alert-info alert-soft text-sm">
          <Loader size="sm" label={t('settings.programSettings.settingUp')} className="text-info" />
          {t('settings.programSettings.settingTheProgramUpMembersCan')}
        </p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <RuleTile
          label={t('settings.programSettings.earnRate2')}
          value={percentFromBps(program.earnBps)}
          hint={<EarnExample bps={program.earnBps} pointValueVnd={program.pointValueVnd} />}
          action={changeButton(
            t('settings.programSettings.changeEarnRate'),
            () => change('EARN_RATE'),
            !!rateOpen,
          )}
        />
        <RuleTile
          label={t('settings.programSettings.s1PointIsWorth')}
          value={fmtVnd(program.pointValueVnd)}
          hint={t('settings.programSettings.offALaterPurchase')}
          action={changeButton(t('settings.ruleChange.changePointValue'), () =>
            changeRule('UPDATE_POINT_VALUE'),
          )}
        />
        <RuleTile
          label={t('settings.programSettings.pointsLast')}
          // Both null: points never expire. Days only for a program set up before months.
          value={
            program.expiryMonths !== null
              ? countOf(program.expiryMonths, 'month')
              : program.expiryDays !== null
                ? countOf(program.expiryDays, 'day')
                : t('settings.programSetupWizard.neverExpire')
          }
          hint={t('settings.programSettings.pointsAlreadyEarnedKeepTheExpiry')}
          action={changeButton(t('settings.ruleChange.changeExpiry'), () =>
            changeRule('UPDATE_POINT_EXPIRY'),
          )}
        />
        <RuleTile
          label={t('settings.rulesVersions.noticePeriod')}
          value={countOf(program.noticeDays, 'day')}
          hint={t('settings.ruleChange.noticeHint')}
          action={changeButton(t('settings.ruleChange.changeNoticePeriod'), () =>
            changeRule('UPDATE_NOTICE_PERIOD'),
          )}
        />
      </dl>

      {!settingUp && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-box bg-base-200 px-3 py-2 text-xs">
          <p className="flex items-center gap-2">
            <Scales size={16} className="shrink-0" aria-hidden />
            {t('settings.programSettings.rulesAndBudgetAreVerified')}
          </p>
          <div className="flex gap-1">
            <Button className="btn-ghost btn-xs" onClick={() => openEvidence({ kind: 'program' })}>
              {t('settings.programSettings.checkTheRules')}
            </Button>
            <Button className="btn-ghost btn-xs" onClick={() => openEvidence({ kind: 'budget' })}>
              {t('settings.programSettings.checkTheBudget')}
            </Button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Card
          dense
          title={t('settings.programSettings.pointsBudget')}
          className="xl:col-span-2"
          actions={
            owner && !settingUp ? (
              <div className="flex flex-wrap gap-1">
                <Button
                  className="btn-primary btn-xs"
                  icon={Plus}
                  disabled={!!topUpOpen || !figures || figures.headroom === 0}
                  onClick={() => change('TOP_UP')}
                >
                  {t('settings.programSettings.topUpBudget')}
                </Button>
                <Button
                  className="btn-xs"
                  icon={ArrowUp}
                  disabled={!!capOpen || !figures}
                  onClick={() => change('RAISE_CAP')}
                >
                  {t('settings.programSettings.raiseCap')}
                </Button>
                <Button
                  className="btn-xs"
                  icon={ArrowDown}
                  disabled={!!capOpen || !figures || figures.headroom === 0}
                  onClick={() => change('LOWER_CAP')}
                >
                  {t('settings.programSettings.lowerCap')}
                </Button>
              </div>
            ) : undefined
          }
        >
          <div className="flex flex-col gap-4">
            {budget.data && (
              <>
                <BudgetMeter budget={budget.data} percents={alerts.data?.usedPercents ?? []} />
                <AwaitingEarns budget={budget.data} />
              </>
            )}
            {/* Top-ups and cap changes need the budget's figures: say when they could not be read. */}
            {!settingUp && budget.isError && (
              <ErrorState error={budget.error} onRetry={() => void budget.refetch()} />
            )}
            <dl className="grid gap-4 sm:grid-cols-2">
              <Term
                label={t('settings.programSettings.startingBudget')}
                value={countOf(program.initialBudget, 'point')}
                hint={t('settings.programSettings.beforeAnyTopUpTheLive')}
              />
              <Term
                label={t('settings.programSettings.budgetCap')}
                value={countOf(program.budgetCap, 'point')}
                hint={
                  figures ? (
                    <>
                      {figures.headroom > 0
                        ? t('settings.programSettings.headroomPointsLeftToTopUp', {
                            headroom: fmtNumber(figures.headroom),

                            value:
                              headroomSales !== null
                                ? t('settings.programSettings.ofMemberPurchases', {
                                    sales: fmtVnd(headroomSales),
                                  })
                                : '',
                          })
                        : t('settings.programSettings.fullyFundedRaiseTheCapTo')}
                      {daysLeft !== null &&
                        ` ${t('settings.programSettings.reachCapIn', { days: PACE_DAYS, left: fmtNumber(daysLeft) })}`}
                    </>
                  ) : (
                    t('settings.programSettings.theMostTheBudgetCanGrow')
                  )
                }
              />
            </dl>
            <p className="text-xs opacity-60">
              {t('settings.programSettings.earnsWaitWhenTheBudgetRunsOut')}
            </p>
            {owner && (rateOpen || topUpOpen || capOpen) && (
              <p className="text-xs opacity-60">
                {t('settings.programSettings.oneChangeOfEachKindAt')}
              </p>
            )}
          </div>
        </Card>
        {!settingUp && (
          <AlertsSummary
            owner={owner}
            open={alertsOpen}
            onToggle={() => setAlertsOpen((now) => !now)}
          />
        )}
      </div>
      {/* Kept mounted while closed, so closing it doesn't drop changes not yet saved. */}
      {!settingUp && (
        <div hidden={!alertsOpen}>
          <BudgetAlertsCard owner={owner} withMeter={false} />
        </div>
      )}

      {!settingUp ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <RulesVersions
            onCancel={owner ? cancelChange : undefined}
            canCancel={canCancel}
            showCurrent={false}
          />
          {history}
        </div>
      ) : (
        history
      )}

      <ChangeDialog
        dialog={dialog}
        slug={slug}
        announced={announced.UPDATE_EARN_RATE}
        cancelling={cancelling}
        currentBps={program.earnBps}
        pointValueVnd={program.pointValueVnd}
        figures={figures}
        remaining={budget.data?.remaining ?? null}
        pace={pace}
        onClose={() => setDialog(null)}
      />
      <RuleChangeDialog
        type={ruleDialog}
        slug={slug}
        program={program}
        announced={announced}
        cancelling={cancelling}
        onClose={() => setRuleDialog(null)}
      />
    </>
  );
}

/** One rule as a figure: its name, its value, what it means and, for the Owner, what changes it. */
function RuleTile({
  label,
  value,
  hint,
  action,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-box border border-base-300 bg-base-100 px-4 py-3 part-wash [--wash-strength:8%] [--wash-tone:var(--color-primary)]">
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs opacity-60">{hint}</dd>}
      {action && <dd className="mt-auto pt-2">{action}</dd>}
    </div>
  );
}

/**
 * The budget alerts in a few lines, beside the budget: the full form opens below on demand, as the
 * alerts are set once and read far more often than changed.
 */
function AlertsSummary({
  owner,
  open,
  onToggle,
}: {
  owner: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const alerts = useBudgetAlerts();
  const lines = alerts.data
    ? [
        alerts.data.usedPercents.length > 0 &&
          t('settings.budgetAlerts.summaryPercents', {
            marks: alerts.data.usedPercents.map((percent) => `${percent}%`).join(', '),
          }),
        alerts.data.daysLeft !== null &&
          t('settings.budgetAlerts.summaryDays', { days: fmtNumber(alerts.data.daysLeft) }),
        alerts.data.dailyPoints !== null &&
          t('settings.budgetAlerts.summaryDaily', { points: fmtNumber(alerts.data.dailyPoints) }),
        alerts.data.quietHours !== null &&
          t('settings.budgetAlerts.summaryQuiet', { hours: fmtNumber(alerts.data.quietHours) }),
        alerts.data.email && t('settings.budgetAlerts.summaryEmail'),
      ].filter((line): line is string => typeof line === 'string')
    : [];
  return (
    <Card
      dense
      title={t('settings.budgetAlerts.title')}
      actions={
        <Button
          className="btn-xs"
          icon={open ? undefined : Bell}
          aria-expanded={open}
          onClick={onToggle}
        >
          {open
            ? t('settings.budgetAlerts.closeAlerts')
            : owner
              ? t('settings.budgetAlerts.editAlerts')
              : t('settings.budgetAlerts.viewAlerts')}
        </Button>
      }
    >
      {alerts.isPending ? (
        <Loader label={t('settings.budgetAlerts.loading')} block />
      ) : alerts.isError ? (
        <ErrorState error={alerts.error} onRetry={() => void alerts.refetch()} />
      ) : lines.length ? (
        <ul className="flex flex-col gap-2 text-sm">
          {lines.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm opacity-60">{t('settings.budgetAlerts.summaryNone')}</p>
      )}
    </Card>
  );
}

/**
 * Every program request, newest first, with where it is and the reasons on both sides. The Owner
 * can send a top-up or cap change that never reached the blockchain again, unchanged, and it
 * applies at once. A failed set-up is sent again from the set-up form, which asks for the slug.
 */
function RequestHistory({
  requests,
  owner,
  programStatus,
}: {
  requests: ChangeRequest[];
  owner: boolean;
  programStatus: string | null;
}) {
  const propose = useProposeProgramChange();
  const resend = (request: ChangeRequest) =>
    propose.mutate({
      requestType: request.requestType as ProgramRequestType,
      reason: request.requestReason ?? t('settings.programSettings.sendingAgainItWasNotApplied'),
      payload: proposalPayload(request.requestType as ProgramRequestType, request.payload),
    });
  if (!requests.length) return null;
  return (
    <Card dense title={t('settings.programSettings.programRequests')}>
      <ol className="-my-2 divide-y divide-base-300">
        {requests.map((request) => {
          const state = requestState(request);
          const type = request.requestType as ProgramRequestType;
          return (
            <li key={request.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="font-medium">{REQUEST_TITLES[type]}</span>
                <span
                  className={cn('flex items-center gap-1.5 font-medium', TONE_CLASS[state.tone])}
                >
                  <span aria-hidden className={cn('size-2 rounded-full', DOT_CLASS[state.tone])} />
                  {state.label}
                </span>
              </div>
              <p className="opacity-80">{requestSummary(type, request.payload)}</p>
              {state.detail && <p className="text-xs opacity-70">{state.detail}</p>}
              <p className="text-xs opacity-55">
                {t('settings.programSettings.sentCreatedat', {
                  createdAt: fmtDate(request.createdAt),
                })}
                {/* A set-up's reason is the summary the console wrote: the line above says it. */}
                {request.requestReason &&
                  type !== 'PROVISION_PROGRAM' &&
                  `: "${request.requestReason}"`}
              </p>
              {request.reviewReason &&
                (appliedWithoutReview(request) ? (
                  <p className="text-xs opacity-70">
                    {appliedWithoutReviewText(request.reviewReason)}
                  </p>
                ) : (
                  <ReviewReason request={request} />
                ))}
              {request.command?.errorMessage && request.command.status !== 'SUBMITTED' && (
                <p className="flex items-start gap-1.5 text-xs text-error mt-4">
                  <Warning size={14} className="mt-0.5 shrink-0" aria-hidden />
                  {request.command.errorMessage}
                </p>
              )}
              {owner && canResend(request, requests, programStatus) && (
                <Button
                  className="btn-block mt-3 self-start"
                  icon={ArrowClockwise}
                  loading={propose.isPending}
                  onClick={() => resend(request)}
                >
                  {t('settings.programSettings.sendAgain')}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * The loyalty program's terms. Nobody edits them directly: the Owner requests a set-up, which a
 * System Admin reviews; a top-up within the cap applies at once, an earn-rate change once the Owner
 * types the organization's slug, and a cap change, up or down, at once after a code from the
 * Owner's sign-in email (the shared email code dialog). OctaP applies what needs the chain on the
 * blockchain. Business Developers see the same, read-only.
 */
export function ProgramSettings({
  organization,
  owner,
}: {
  organization: Organization;
  owner: boolean;
}) {
  const requests = useProgramRequests();
  const program = organization.program;
  const open = (type: ProgramRequestType) =>
    requests.data?.find((request) => request.requestType === type && isOpen(request));

  if (requests.error)
    return <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />;
  if (!requests.data)
    return <Loader label={t('settings.programSettings.loadingTheProgram')} block />;

  const setupOpen = open('PROVISION_PROGRAM');
  // The latest set-up, when OctaP rejected it: the wizard starts from it, with the reason on top.
  const lastSetup = requests.data.find((request) => request.requestType === 'PROVISION_PROGRAM');
  const rejected = lastSetup?.status === 'REJECTED' ? lastSetup : undefined;
  const history = (
    <RequestHistory
      requests={requests.data}
      owner={owner}
      programStatus={program?.status ?? null}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      {program ? (
        <Terms
          program={program}
          slug={organization.slug}
          owner={owner}
          open={open}
          history={history}
        />
      ) : setupOpen ? (
        <Card>
          <EmptyState
            icon={Coins}
            title={requestState(setupOpen).label}
            description={`${requestSummary('PROVISION_PROGRAM', setupOpen.payload)}. ${
              requestState(setupOpen).detail ??
              t('settings.programSettings.aSystemAdminWillReviewIt')
            }`}
          />
        </Card>
      ) : owner ? (
        <ProgramSetupWizard
          key={rejected?.id ?? 'new'}
          rejected={rejected}
          slug={organization.slug}
        />
      ) : (
        <Card>
          <EmptyState
            icon={Coins}
            title={t('settings.programSettings.noLoyaltyProgramYet')}
            description={t('settings.programSettings.theOrganizationsOwnerSetsItUp')}
          />
        </Card>
      )}
      {!program && history}
    </div>
  );
}

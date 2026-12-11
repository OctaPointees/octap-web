import { useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowClockwise,
  ArrowDown,
  ArrowUp,
  Coins,
  PencilSimple,
  Plus,
  Scales,
  Warning,
} from 'phosphor-react';
import type { ConsoleOrganizationsOrganizationResponse } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { unwrap, useAuth } from '@octap/shared/authentication';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { useEvidenceLink } from '@octap/shared/evidence';
import { FormField, TextInput } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import { useIssuanceBudget } from '@/app/dashboard/hooks/useDashboardData';
import {
  appliedWithoutReview,
  bpsFromPercent,
  capDirection,
  capFigures,
  daysUntilCap,
  monthsOfHeadroom,
  PACE_DAYS,
  refusalMessage,
  salesForPoints,
  selfServeRaise,
  SELF_SERVE_CAP_RAISE_FACTOR,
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
} from '../domain/program';
import { ProgramSetupWizard } from './ProgramSetupWizard';
import {
  useEarnPace,
  useProgramRequests,
  useProposeProgramChange,
} from '../hooks/useProgramRequests';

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
      A {fmtVnd(EXAMPLE_PURCHASE)} purchase earns {fmtNumber(points)} points, worth{' '}
      {fmtVnd(points * pointValueVnd)} off.
    </>
  );
}

/**
 * The reason every program request carries: for the System Admin who reviews it, or, for a change
 * that applies without review, for the organization's audit log.
 */
function ReasonField({
  value,
  onChange,
  reviewed = true,
}: {
  value: string;
  onChange: (value: string) => void;
  reviewed?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {reviewed ? 'Reason for the System Admin' : 'Reason, kept in the audit log'}
      <textarea
        className="textarea w-full font-normal"
        rows={2}
        maxLength={1000}
        required
        placeholder="For example: launching the program at our first store"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/**
 * "≈ 120,000,000 ₫ of member purchases at a 1% earn rate": what a number of points means in sales, since Owners
 * think in sales and the budget is in points (core #153). Nothing at a 0% rate or without a figure.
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
      ≈ {fmtVnd(sales)} of member purchases at a {percentFromBps(bps)} earn rate.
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
 * The organization's slug typed exactly, AWS-style, before a change that applies without review
 * (OCT-407). Core checks the same text, so this only spares a round trip.
 */
function ConfirmSlugField({
  slug,
  value,
  onChange,
}: {
  slug: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      label={
        <>
          Type <code className="rounded bg-base-200 px-1 font-mono">{slug}</code> to confirm
        </>
      }
      hint="This applies without review."
    >
      <TextInput
        className="w-full font-mono"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={value !== '' && value !== slug}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

/**
 * Raise the cap at once instead of waiting for review: the Owner asks for a code at their own
 * sign-in email and types it. Offered up to twice the current cap; Core also allows it once a day
 * per program, and says so if this is the second. Without a code the raise goes to a System Admin.
 */
function RaiseNowField({
  cap,
  available,
  sentTo,
  onSent,
  code,
  onCode,
}: {
  cap: number;
  available: boolean;
  sentTo: string | null;
  onSent: (sentTo: string) => void;
  code: string;
  onCode: (code: string) => void;
}) {
  const { api } = useAuth();
  const { organizationId } = useOrganization();
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const limit = cap * SELF_SERVE_CAP_RAISE_FACTOR;

  async function send() {
    setSending(true);
    setFailure('');
    try {
      const sent = await unwrap(api.console.capRaiseCode({ organizationId }));
      onSent(sent.sentTo);
    } catch (cause) {
      setFailure(
        cause instanceof Error && cause.message ? cause.message : 'The code could not be sent.',
      );
    } finally {
      setSending(false);
    }
  }

  if (!available)
    return (
      <p className="rounded-box bg-base-200 px-3 py-2 text-xs">
        Up to {fmtNumber(limit)} points ({SELF_SERVE_CAP_RAISE_FACTOR}× the cap), you can raise it
        at once with a code from your email. Above that, a System Admin reviews it.
      </p>
    );
  return (
    <div className="flex flex-col gap-2 rounded-box bg-base-200 px-3 py-3 text-sm">
      <p className="font-medium">Raise it now, without review</p>
      <p className="text-xs opacity-70">
        Up to {fmtNumber(limit)} points, once a day. We send a code to your sign-in email to check
        it is you. Without a code, the raise goes to a System Admin.
      </p>
      {sentTo ? (
        <FormField label={`Code sent to ${sentTo}`}>
          <TextInput
            className="w-40 font-mono tracking-widest"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => onCode(event.target.value.replace(/\D/g, ''))}
          />
        </FormField>
      ) : null}
      <div>
        <Button className="btn-sm" loading={sending} onClick={() => void send()}>
          {sentTo ? 'Send a new code' : 'Email me a code'}
        </Button>
      </div>
      {failure && (
        <p role="alert" className="text-xs text-error">
          {failure}
        </p>
      )}
    </div>
  );
}

/**
 * One program change in a dialog: a new earn rate (applies once confirmed), a top-up (applies within
 * the cap), a higher cap (waits for a System Admin) or a lower cap (applies once confirmed).
 */
function ChangeDialog({
  dialog,
  slug,
  currentBps,
  pointValueVnd,
  figures,
  remaining,
  pace,
  onClose,
}: {
  dialog: Dialog | null;
  slug: string;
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
  // Null until the Owner types: a higher cap starts from the suggestion (core #153).
  const [typed, setValue] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  // A raise within twice the cap applies at once with a code sent to the Owner's own email.
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const kind = dialog ?? 'EARN_RATE';
  // A higher cap and a top-up start from a figure worked out from the real pace (core #153).
  const suggestion =
    kind === 'RAISE_CAP' && figures
      ? suggestedCap(figures, pace)
      : kind === 'TOP_UP' && figures
        ? suggestedTopUp(figures.headroom, pace)
        : null;
  const value = typed ?? (suggestion ? fmtNumber(suggestion) : '');
  const rate = kind === 'EARN_RATE';
  const confirmed = kind === 'EARN_RATE' || kind === 'LOWER_CAP';
  const bps = rate ? bpsFromPercent(value) : null;
  const number = rate ? null : wholeNumber(value);
  const canRaiseNow = kind === 'RAISE_CAP' && !!figures && selfServeRaise(number, figures.cap);
  const raiseNow = canRaiseNow && /^\d{6}$/.test(code);
  const reviewed = kind === 'RAISE_CAP' && !raiseNow;

  const copy: Record<
    Dialog,
    { title: string; description: string; label: string; submit: string }
  > = {
    EARN_RATE: {
      title: REQUEST_TITLES.UPDATE_EARN_RATE,
      description: `Now ${percentFromBps(currentBps)}. Applies without review once you confirm. Points earned after that use it.`,
      label: 'New earn rate',
      submit: 'Change earn rate',
    },
    TOP_UP: {
      title: REQUEST_TITLES.BUDGET_TOP_UP,
      description: figures
        ? `Applies without review, up to ${fmtNumber(figures.headroom)} more points under the ${fmtNumber(figures.cap)} point cap. The budget only grows.`
        : 'Applies without review within the budget cap. The budget only grows.',
      label: 'Points to add',
      submit: 'Top up',
    },
    RAISE_CAP: {
      title: 'Raise the budget cap',
      description: figures
        ? `Now ${fmtNumber(figures.cap)} points. Top-ups within the cap need no review, so a higher cap needs a code from your email, or a System Admin's review.`
        : "Top-ups within the cap need no review, so a higher cap needs a code from your email, or a System Admin's review.",
      label: 'New budget cap',
      submit: raiseNow ? 'Raise now' : 'Send for review',
    },
    LOWER_CAP: {
      title: 'Lower the budget cap',
      description: figures
        ? `Now ${fmtNumber(figures.cap)} points, and the program is funded with ${fmtNumber(figures.funded)}. Applies without review once you confirm, and can't go below what is funded.`
        : "Applies without review once you confirm, and can't go below what is funded.",
      label: 'New budget cap',
      submit: 'Lower the cap',
    },
  };
  const text = copy[kind];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (rate) {
      if (bps === null)
        return setError('Enter an earn rate from 0% to 100%, with at most two decimals.');
      if (bps === currentBps) return setError("That's the current earn rate.");
    } else if (number === null) return setError('Enter a whole number of points, at least 1.');
    if (kind === 'TOP_UP' && figures && number! > figures.headroom)
      return setError(
        `At most ${fmtNumber(figures.headroom)} points fit under the cap. Raise the cap first.`,
      );
    if (kind === 'RAISE_CAP' && figures && capDirection(number!, figures) !== 'raise')
      return setError(`Enter more than the current ${fmtNumber(figures.cap)} points.`);
    if (kind === 'LOWER_CAP' && figures && capDirection(number!, figures) !== 'lower')
      return setError(
        `Enter less than ${fmtNumber(figures.cap)} and at least ${fmtNumber(figures.funded)} points.`,
      );
    if (reason.trim().length < 3)
      return setError(
        reviewed ? 'Add a reason so a System Admin can review it.' : 'Add a reason for the record.',
      );
    if (confirmed && confirmation !== slug) return setError(`Type ${slug} exactly to confirm.`);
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
        ...(raiseNow ? { verificationCode: code } : {}),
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
            With the same member purchases, the {fmtNumber(available!)} points still available (left
            in the budget plus room under the cap) last about {fmtNumber(daysAt(bps)!)} days instead
            of {fmtNumber(daysAt(currentBps)!)}.
          </>
        )}
    </>
  ) : kind === 'TOP_UP' ? (
    <>
      {suggestion
        ? `Suggested: about a month of points at the last ${PACE_DAYS} days' pace (≈ ${fmtNumber(Math.round(pace!))} a day), added to what is left. `
        : ''}
      {figures && `Up to ${fmtNumber(figures.headroom)} points fit under the cap. `}
      <SalesLine points={number} bps={currentBps} pointValueVnd={pointValueVnd} />
    </>
  ) : kind === 'RAISE_CAP' ? (
    <>
      {suggestion
        ? `Suggested: what is funded (${fmtNumber(figures!.funded)}) plus ${SUGGESTED_CAP_MONTHS} months of points at the last ${PACE_DAYS} days' pace (≈ ${fmtNumber(Math.round(pace!))} a day), so you can top up on your own for about ${SUGGESTED_CAP_MONTHS} months. A System Admin reviews it against that pace. `
        : pace && figures
          ? `At the last ${PACE_DAYS} days' pace, the current cap already leaves about ${fmtNumber(monthsOfHeadroom(figures.headroom, pace))} months of top-ups, so a higher cap isn't needed yet. `
          : `No points were earned in the last ${PACE_DAYS} days to suggest a figure from. `}
      <SalesLine points={number} bps={currentBps} pointValueVnd={pointValueVnd} />
    </>
  ) : (
    <>
      {figures &&
        `At least ${fmtNumber(figures.funded)} points, what the program is funded with: points already funded stay, a lower cap only limits how far you can top up on your own. `}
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
        setCode('');
        setSentTo(null);
      }}
      size="sm"
      title={text.title}
      description={text.description}
      footer={
        <>
          <Button className="btn-ghost" disabled={propose.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            className={confirmed ? 'btn-warning' : 'btn-primary'}
            disabled={confirmed && confirmation !== slug}
            loading={propose.isPending}
          >
            {text.submit}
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
            <span className="opacity-60">{rate ? '%' : 'points'}</span>
          </label>
        </FormField>
        {kind === 'RAISE_CAP' && figures && (
          <RaiseNowField
            cap={figures.cap}
            available={canRaiseNow}
            sentTo={sentTo}
            onSent={setSentTo}
            code={code}
            onCode={setCode}
          />
        )}
        <ReasonField value={reason} onChange={setReason} reviewed={reviewed} />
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
}: {
  program: NonNullable<Organization['program']>;
  slug: string;
  owner: boolean;
  open: (type: ProgramRequestType) => ChangeRequest | undefined;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const settingUp = program.status !== 'ACTIVE';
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
  // A higher cap waiting for review blocks another cap change of either kind (409 on Core).
  const capOpen = open('PROGRAM_CAP_CHANGE');
  const { open: openEvidence } = useEvidenceLink();

  return (
    <Card>
      {settingUp && (
        <p role="status" className="alert alert-info alert-soft mb-4 text-sm">
          <Loader size="sm" label="Setting up" className="text-info" />
          Setting the program up. Members can earn once it&apos;s ready.
        </p>
      )}
      <dl className="grid gap-5 sm:grid-cols-2">
        <Term
          label="Earn rate"
          value={percentFromBps(program.earnBps)}
          hint={<EarnExample bps={program.earnBps} pointValueVnd={program.pointValueVnd} />}
        />
        <Term
          label="1 point is worth"
          value={fmtVnd(program.pointValueVnd)}
          hint="Off a later purchase."
        />
        <Term
          label="Points last"
          // Both null: points never expire. Days only for a program set up before months.
          value={
            program.expiryMonths !== null
              ? `${program.expiryMonths} months`
              : program.expiryDays !== null
                ? `${fmtNumber(program.expiryDays)} days`
                : 'Never expire'
          }
          hint="Points already earned keep the expiry they were earned with."
        />
        <Term
          label="Starting budget"
          value={`${fmtNumber(program.initialBudget)} points`}
          hint="Before any top-up. The live figure is on the dashboard."
        />
        <Term
          label="Budget cap"
          value={`${fmtNumber(program.budgetCap)} points`}
          hint={
            figures ? (
              <>
                {figures.headroom > 0
                  ? `${fmtNumber(figures.headroom)} points left to top up without review${
                      headroomSales !== null
                        ? ` (≈ ${fmtVnd(headroomSales)} of member purchases)`
                        : ''
                    }.`
                  : 'Fully funded. Raise the cap to top up again.'}
                {daysLeft !== null &&
                  ` At the last ${PACE_DAYS} days' pace, members reach the cap in about ${fmtNumber(daysLeft)} days.`}
              </>
            ) : (
              'The most the budget can grow to with top-ups.'
            )
          }
        />
      </dl>
      <p className="mt-4 text-xs opacity-60">
        The budget is split into parts so many purchases can earn at once. So an earn can be refused
        shortly before the whole budget runs out. Top up when the low-budget warning appears.
      </p>
      {!settingUp && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-box bg-base-200 px-3 py-2 text-xs">
          <p className="flex items-center gap-2">
            <Scales size={16} className="shrink-0" aria-hidden />
            The earn rate, how long points last and the budget are verified.
          </p>
          <div className="flex gap-1">
            <Button className="btn-ghost btn-xs" onClick={() => openEvidence({ kind: 'program' })}>
              Check the rules
            </Button>
            <Button className="btn-ghost btn-xs" onClick={() => openEvidence({ kind: 'budget' })}>
              Check the budget
            </Button>
          </div>
        </div>
      )}
      {owner && !settingUp && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-base-300 pt-4">
          <Button
            className="btn-sm"
            icon={PencilSimple}
            disabled={!!rateOpen}
            onClick={() => setDialog('EARN_RATE')}
          >
            Change earn rate
          </Button>
          <Button
            className="btn-sm"
            icon={Plus}
            disabled={!!topUpOpen || !figures || figures.headroom === 0}
            onClick={() => setDialog('TOP_UP')}
          >
            Top up budget
          </Button>
          <Button
            className="btn-sm"
            icon={ArrowUp}
            disabled={!!capOpen || !figures}
            onClick={() => setDialog('RAISE_CAP')}
          >
            Raise cap
          </Button>
          <Button
            className="btn-sm"
            icon={ArrowDown}
            disabled={!!capOpen || !figures || figures.headroom === 0}
            onClick={() => setDialog('LOWER_CAP')}
          >
            Lower cap
          </Button>
          {(rateOpen || topUpOpen || capOpen) && (
            <span className="text-xs opacity-60">
              One change of each kind at a time. See its progress below.
            </span>
          )}
        </div>
      )}
      <ChangeDialog
        dialog={dialog}
        slug={slug}
        currentBps={program.earnBps}
        pointValueVnd={program.pointValueVnd}
        figures={figures}
        remaining={budget.data?.remaining ?? null}
        pace={pace}
        onClose={() => setDialog(null)}
      />
    </Card>
  );
}

/**
 * Every program request, newest first, with where it is and the reasons on both sides. The Owner
 * can send one that never reached the blockchain again, unchanged, for a fresh review.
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
      reason: request.requestReason ?? 'Sending again: it was not applied',
      payload: proposalPayload(request.requestType as ProgramRequestType, request.payload),
    });
  if (!requests.length) return null;
  return (
    <Card title="Program requests">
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
                Sent {fmtDate(request.createdAt)}
                {/* A set-up's reason is the summary the console wrote: the line above says it. */}
                {request.requestReason &&
                  type !== 'PROVISION_PROGRAM' &&
                  `: "${request.requestReason}"`}
              </p>
              {request.reviewReason &&
                (appliedWithoutReview(request) ? (
                  <p className="text-xs opacity-70">{request.reviewReason}</p>
                ) : (
                  <p className="text-xs opacity-70">
                    System Admin: &ldquo;{request.reviewReason}&rdquo;
                  </p>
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
                  Send again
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
 * The loyalty program's terms (OCT-348). Nobody edits them directly: the Owner requests a set-up or
 * a higher budget cap, which a System Admin reviews; a top-up within the cap applies at once
 * (OCT-406), and an earn-rate change or a lower cap applies once the Owner types the organization's
 * slug (OCT-407). OctaP applies what needs the chain on the blockchain. Business Developers see the
 * same, read-only.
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
  if (!requests.data) return <Loader label="Loading the program" block />;

  const setupOpen = open('PROVISION_PROGRAM');
  // The latest set-up, when OctaP rejected it: the wizard starts from it, with the reason on top.
  const lastSetup = requests.data.find((request) => request.requestType === 'PROVISION_PROGRAM');
  const rejected = lastSetup?.status === 'REJECTED' ? lastSetup : undefined;
  return (
    <div className="flex flex-col gap-4">
      {program ? (
        <Terms program={program} slug={organization.slug} owner={owner} open={open} />
      ) : setupOpen ? (
        <Card>
          <EmptyState
            icon={Coins}
            title={requestState(setupOpen).label}
            description={`${requestSummary('PROVISION_PROGRAM', setupOpen.payload)}. ${
              requestState(setupOpen).detail ?? 'A System Admin will review it.'
            }`}
          />
        </Card>
      ) : owner ? (
        <ProgramSetupWizard key={rejected?.id ?? 'new'} rejected={rejected} />
      ) : (
        <Card>
          <EmptyState
            icon={Coins}
            title="No loyalty program yet"
            description="The organization's Owner sets it up here, and a System Admin approves it."
          />
        </Card>
      )}
      <RequestHistory
        requests={requests.data}
        owner={owner}
        programStatus={program?.status ?? null}
      />
    </div>
  );
}

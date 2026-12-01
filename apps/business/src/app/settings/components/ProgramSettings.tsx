import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowClockwise, ArrowUp, Coins, PencilSimple, Warning } from 'phosphor-react';
import type { ConsoleOrganizationsOrganizationResponse } from '@octap/internal-sdk';
import { Button, Modal } from '@octap/shared/components';
import { FormField, TextInput } from '@/components/shared/Controls';
import { Card, EmptyState, ErrorState } from '@/components/shared/Display';
import { Loader } from '@/components/shared/Loader';
import { cn } from '@/utils/cn';
import { fmtDate, fmtNumber, fmtVnd } from '@/utils/format';
import {
  bpsFromPercent,
  canResend,
  isOpen,
  LIMITS,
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
import { useProgramRequests, useProposeProgramChange } from '../hooks/useProgramRequests';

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

/** "A 100,000 ₫ purchase earns 5,000 points", for a valid rate. */
function EarnExample({ bps }: { bps: number | null }) {
  if (bps === null) return null;
  return (
    <>
      A {fmtVnd(EXAMPLE_PURCHASE)} purchase earns{' '}
      {fmtNumber(pointsForPurchase(EXAMPLE_PURCHASE, bps))} points.
    </>
  );
}

/** The reason every program request carries, for the System Admin who reviews it. */
function ReasonField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      Reason for the System Admin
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

/** The Owner sets up the program: earn rate, how long points last, and the budget. */
function SetupForm() {
  const propose = useProposeProgramChange();
  const [percent, setPercent] = useState('');
  const [expiry, setExpiry] = useState('365');
  const [budget, setBudget] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const bps = bpsFromPercent(percent);
  const expiryDays = wholeNumber(expiry, LIMITS.expiryDays.min, LIMITS.expiryDays.max);
  const totalBudget = wholeNumber(budget);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (bps === null)
      return setError('Enter an earn rate from 0% to 100%, with at most two decimals.');
    if (expiryDays === null)
      return setError(
        `Points must last from ${LIMITS.expiryDays.min} to ${fmtNumber(LIMITS.expiryDays.max)} days.`,
      );
    if (totalBudget === null) return setError('Enter a budget of at least 1 point.');
    if (reason.trim().length < 3) return setError('Add a reason so a System Admin can review it.');
    setError('');
    propose.mutate({
      requestType: 'PROVISION_PROGRAM',
      reason: reason.trim(),
      payload: { earnBps: bps, expiryDays, totalBudget },
    });
  };

  return (
    <Card>
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <div>
          <h3 className="font-semibold">Set up your loyalty program</h3>
          <p className="mt-1 text-sm opacity-65">
            Choose how members earn points. A System Admin reviews it, then OctaP creates the
            program on the blockchain.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField
            label="Earn rate"
            hint={
              bps === null ? 'Points members earn per purchase amount.' : <EarnExample bps={bps} />
            }
          >
            <label className="input w-full">
              <TextInput
                className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
                inputMode="decimal"
                placeholder="5"
                value={percent}
                onChange={(event) => setPercent(event.target.value)}
              />
              <span className="opacity-60">%</span>
            </label>
          </FormField>
          <FormField label="Points last" hint="Can't be changed once the program is set up.">
            <label className="input w-full">
              <TextInput
                className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
                inputMode="numeric"
                value={expiry}
                onChange={(event) => setExpiry(event.target.value)}
              />
              <span className="opacity-60">days</span>
            </label>
          </FormField>
          <FormField label="Budget" hint="The most points it can issue before a top-up.">
            <label className="input w-full">
              <TextInput
                className="h-full min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none !outline-none"
                inputMode="numeric"
                placeholder="1,000,000"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              />
              <span className="opacity-60">points</span>
            </label>
          </FormField>
        </div>
        <ReasonField value={reason} onChange={setReason} />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" className="btn-primary" loading={propose.isPending}>
            Send for review
          </Button>
        </div>
      </form>
    </Card>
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

/** A small request form in a dialog: a new earn rate, or points to add to the budget. */
function RequestDialog({
  type,
  open,
  currentBps,
  onClose,
}: {
  type: 'UPDATE_EARN_RATE' | 'BUDGET_TOP_UP';
  open: boolean;
  currentBps: number;
  onClose: () => void;
}) {
  const propose = useProposeProgramChange();
  const formId = useId();
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const rate = type === 'UPDATE_EARN_RATE';
  const bps = rate ? bpsFromPercent(value) : null;
  const amount = rate ? null : wholeNumber(value);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (rate && bps === null)
      return setError('Enter an earn rate from 0% to 100%, with at most two decimals.');
    if (rate && bps === currentBps) return setError("That's the current earn rate.");
    if (!rate && amount === null) return setError('Enter at least 1 point.');
    if (reason.trim().length < 3) return setError('Add a reason so a System Admin can review it.');
    setError('');
    propose.mutate(
      {
        requestType: type,
        reason: reason.trim(),
        payload: rate ? { earnBps: bps! } : { amount: amount! },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && !propose.isPending && onClose()}
      onExited={() => {
        setValue('');
        setReason('');
        setError('');
      }}
      size="sm"
      title={REQUEST_TITLES[type]}
      description={
        rate
          ? `Now ${percentFromBps(currentBps)}. The new rate applies to points earned after it's approved.`
          : 'Adds points the program can issue. The budget only grows.'
      }
      footer={
        <>
          <Button className="btn-ghost" disabled={propose.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} className="btn-primary" loading={propose.isPending}>
            Send for review
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        <FormField
          label={rate ? 'New earn rate' : 'Points to add'}
          hint={rate ? <EarnExample bps={bps} /> : undefined}
        >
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
        <ReasonField value={reason} onChange={setReason} />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** The program's terms, and for the Owner the requests that change them. */
function Terms({
  program,
  owner,
  open,
}: {
  program: NonNullable<Organization['program']>;
  owner: boolean;
  open: (type: ProgramRequestType) => ChangeRequest | undefined;
}) {
  const [dialog, setDialog] = useState<'UPDATE_EARN_RATE' | 'BUDGET_TOP_UP' | null>(null);
  const rateOpen = open('UPDATE_EARN_RATE');
  const topUpOpen = open('BUDGET_TOP_UP');
  const settingUp = program.status !== 'ACTIVE';

  return (
    <Card>
      {settingUp && (
        <p role="status" className="alert alert-info alert-soft mb-4 text-sm">
          <Loader size="sm" label="Setting up" className="text-info" />
          OctaP is setting the program up on the blockchain. Members can earn once it&apos;s ready.
        </p>
      )}
      <dl className="grid gap-5 sm:grid-cols-3">
        <Term
          label="Earn rate"
          value={percentFromBps(program.earnBps)}
          hint={<EarnExample bps={program.earnBps} />}
        />
        <Term
          label="Points last"
          value={`${fmtNumber(program.expiryDays)} days`}
          hint="Set when the program was created."
        />
        <Term
          label="Starting budget"
          value={`${fmtNumber(program.initialBudget)} points`}
          hint="Before any top-up. The live figure is on the dashboard."
        />
      </dl>
      <p className="mt-4 text-xs opacity-60">
        The budget is split into parts so many purchases can earn at once. So an earn can be refused
        shortly before the whole budget runs out. Top up when the low-budget warning appears.
      </p>
      {owner && !settingUp && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-base-300 pt-4">
          <Button
            className="btn-sm"
            icon={PencilSimple}
            disabled={!!rateOpen}
            onClick={() => setDialog('UPDATE_EARN_RATE')}
          >
            Change earn rate
          </Button>
          <Button
            className="btn-sm"
            icon={ArrowUp}
            disabled={!!topUpOpen}
            onClick={() => setDialog('BUDGET_TOP_UP')}
          >
            Top up budget
          </Button>
          {(rateOpen || topUpOpen) && (
            <span className="text-xs opacity-60">
              One request of each kind at a time. See its progress below.
            </span>
          )}
        </div>
      )}
      <RequestDialog
        type={dialog ?? 'UPDATE_EARN_RATE'}
        open={!!dialog}
        currentBps={program.earnBps}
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
                {request.requestReason && `: "${request.requestReason}"`}
              </p>
              {request.reviewReason && (
                <p className="text-xs opacity-70">
                  System Admin: &ldquo;{request.reviewReason}&rdquo;
                </p>
              )}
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
 * The loyalty program's terms (OCT-348). Nobody edits them directly: the Owner requests a set-up,
 * an earn-rate change or a top-up, a System Admin reviews it, and OctaP applies it on the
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
  if (!requests.data) return <Loader label="Loading the program" block />;

  const setupOpen = open('PROVISION_PROGRAM');
  return (
    <div className="flex flex-col gap-4">
      {program ? (
        <Terms program={program} owner={owner} open={open} />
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
        <SetupForm />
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

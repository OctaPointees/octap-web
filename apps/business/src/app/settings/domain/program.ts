import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { ConsoleChangeRequest } from '@octap/internal-sdk';
import {
  checkProgramTerms,
  daysCovered,
  monthlyPointsFor,
  NOTICE_DAYS,
  POINT_EXPIRY_MONTHS,
  pointsForPurchaseAmount,
  programSummaryLines,
  type ProgramFlagReasons,
  type ProgramTerm,
  type ProgramTermsDraft,
  type ProgramTermWarning,
  type ProgramTermWarningCode,
} from '@octap/contracts';
import { numberFormat, t } from '@octap/shared/i18n';

/**
 * The loyalty program's terms and the requests that change them (OCT-348). The Owner proposes
 * them. A set-up and a higher budget cap wait for a System Admin; a top-up within the cap applies
 * without review (OCT-406), and so do an earn-rate change and a lower cap once the Owner types the
 * organization's slug (OCT-407). Core's worker then applies what needs the chain on Sui. Plain
 * functions with no React, so `node --test` can check them.
 */

export type ChangeRequest = ConsoleChangeRequest;

export const PROGRAM_REQUEST_TYPES = [
  'PROVISION_PROGRAM',
  'UPDATE_EARN_RATE',
  'BUDGET_TOP_UP',
  'PROGRAM_CAP_CHANGE',
] as const;
export type ProgramRequestType = (typeof PROGRAM_REQUEST_TYPES)[number];

export const isProgramRequest = (
  request: ChangeRequest,
): request is ChangeRequest & { requestType: ProgramRequestType } =>
  (PROGRAM_REQUEST_TYPES as readonly string[]).includes(request.requestType);

export const REQUEST_TITLES: Record<ProgramRequestType, string> = {
  get PROVISION_PROGRAM() {
    return t('settings.program.setUpTheProgram');
  },
  get UPDATE_EARN_RATE() {
    return t('settings.program.changeTheEarnRate');
  },
  get BUDGET_TOP_UP() {
    return t('settings.program.topUpTheBudget');
  },
  get PROGRAM_CAP_CHANGE() {
    return t('settings.program.changeTheBudgetCap');
  },
};

/** The earn rate as a percent typed by the Owner: 0 to 100, in steps of 0.01 (one basis point). */
export const LIMITS = {
  percent: { min: 0, max: 100 },
};

const points = () => numberFormat();

/** Basis points as a percent, such as 500 as "5%" and 125 as "1.25%". */
export function percentFromBps(bps: number): string {
  return `${Number((bps / 100).toFixed(2))}%`;
}

/**
 * A percent typed by the Owner as basis points, or null when it isn't one Core accepts: 0 to 100,
 * at most two decimals. A comma works as the decimal mark too ("0,5"), as Vietnamese Owners type it.
 */
export function bpsFromPercent(text: string): number | null {
  const trimmed = text.trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const bps = Math.round(Number(trimmed) * 100);
  return bps >= LIMITS.percent.min * 100 && bps <= LIMITS.percent.max * 100 ? bps : null;
}

/**
 * A positive whole number typed by the Owner, or null. Thousands may be grouped with spaces, commas
 * or dots ("9.000.000", as Vietnamese Owners type it), but only in groups of three, so "1.5" is not
 * read as 15.
 */
export function wholeNumber(text: string, min = 1, max = Number.MAX_SAFE_INTEGER): number | null {
  const spaced = text.trim().replace(/\s/g, '');
  const grouped = /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(spaced);
  const cleaned = grouped ? spaced.replace(/[.,]/g, '') : spaced;
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

/**
 * Points a purchase earns at `bps` when a point is worth `pointValueVnd`, as Core computes them: the
 * purchase counted in whole point-values, then the % back, rounded down.
 */
export function pointsForPurchase(purchase: number, bps: number, pointValueVnd = 1): number {
  return pointsForPurchaseAmount(purchase, bps, pointValueVnd);
}

/** What a request asks for, in a line. */
export function requestSummary(type: ProgramRequestType, payload: unknown): string {
  const value = (payload ?? {}) as Record<string, unknown>;
  const number = (key: string) => (typeof value[key] === 'number' ? (value[key] as number) : null);
  if (type === 'BUDGET_TOP_UP') {
    const amount = number('amount');
    return amount === null
      ? t('settings.program.addToTheBudget')
      : t('settings.program.addAmountPoints', {
          amount: points().format(amount),
        });
  }
  if (type === 'PROGRAM_CAP_CHANGE') {
    const cap = number('budgetCap');
    const before = number('expectedBudgetCap');
    if (cap === null) return t('settings.program.newBudgetCap');
    const verb =
      before === null
        ? t('settings.program.set')
        : cap > before
          ? t('settings.program.raise')
          : t('settings.program.lower');
    return t('settings.program.verbTheBudgetCapToCap', {
      verb: verb,
      cap: points().format(cap),
    });
  }
  const earnBps = number('earnBps');
  const rate =
    earnBps === null
      ? null
      : t('settings.program.earnbpsEarnRate', {
          earnBps: percentFromBps(earnBps),
        });
  if (type === 'UPDATE_EARN_RATE')
    return rate
      ? t('settings.program.newRate', {
          rate: rate,
        })
      : t('settings.program.newEarnRate');
  const pointValue = number('pointValueVnd');
  const months = number('expiryMonths');
  const parts = [
    rate,
    pointValue === null
      ? null
      : t('settings.program.onePointEquals', { value: points().format(pointValue) }),
    value.expiryMonths === null
      ? t('settings.program.pointsNeverExpire')
      : months !== null
        ? t('settings.program.pointsLastMonthsMonths', {
            months: months,
          })
        : number('expiryDays') === null
          ? null
          : t('settings.program.pointsLastValueDays', {
              value: points().format(number('expiryDays')!),
            }),
    number('totalBudget') === null
      ? null
      : t('settings.program.valuePointBudget', {
          value: points().format(number('totalBudget')!),
        }),
    number('budgetCap') === null
      ? null
      : t('settings.program.cappedAtValuePoints', {
          value: points().format(number('budgetCap')!),
        }),
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : t('settings.program.programTerms');
}

export type RequestTone = 'waiting' | 'working' | 'done' | 'problem' | 'muted';

export interface RequestState {
  label: string;
  tone: RequestTone;
  /** What it means for the Owner, when that isn't obvious from the label. */
  detail?: string;
}

/**
 * Where a request is: in review, rejected, then (once approved) how Core's worker applying it on
 * Sui went. `UNKNOWN` means the chain may have been partly changed, so it must not be asked again
 * until OctaP has checked it.
 */
export function requestState(request: ChangeRequest): RequestState {
  if (request.status === 'PENDING')
    return { label: t('settings.program.waitingForReview'), tone: 'waiting' };
  if (request.status === 'REJECTED')
    return { label: t('settings.program.rejected'), tone: 'problem' };
  if (request.status === 'CANCELLED')
    return { label: t('settings.program.cancelled'), tone: 'muted' };
  const command = request.command;
  // A cap change has no chain step: approved (or confirmed by the Owner) means it is in force.
  if (!command)
    return {
      label:
        request.requestType === 'PROGRAM_CAP_CHANGE'
          ? t('settings.program.applied')
          : t('settings.program.approved'),
      tone: 'done',
    };
  switch (command.status) {
    case 'PENDING':
    case 'PROCESSING':
      return {
        label: t('settings.program.beingApplied'),
        tone: 'working',
        detail: appliedWithoutReview(request)
          ? t('settings.program.applying')
          : t('settings.program.approvedSettingItUp'),
      };
    case 'SUBMITTED':
      return { label: t('settings.program.applied'), tone: 'done' };
    case 'FAILED':
      return {
        label: t('settings.program.notApplied'),
        tone: 'problem',
        detail: t('settings.program.notAppliedNothingChangedYouCan'),
      };
    case 'UNKNOWN':
      return {
        label: t('settings.program.beingChecked'),
        tone: 'waiting',
        detail: t('settings.program.itMayHavePartlyAppliedOctap'),
      };
  }
}

/** The fields Core takes when each request is proposed. */
const PROPOSAL_FIELDS: Record<ProgramRequestType, readonly string[]> = {
  PROVISION_PROGRAM: [
    'earnBps',
    'pointValueVnd',
    'expiryMonths',
    'expiryDays',
    'noticeDays',
    'totalBudget',
    'budgetCap',
    'expectedMonthlySales',
    'flagReasons',
  ],
  UPDATE_EARN_RATE: ['earnBps'],
  BUDGET_TOP_UP: ['amount'],
  PROGRAM_CAP_CHANGE: ['budgetCap'],
};

/** What a program request sends as its payload. */
export interface ProgramPayload {
  earnBps?: number;
  pointValueVnd?: number;
  /** `null`: points never expire. */
  expiryMonths?: number | null;
  /** Only on a set-up sent before months; Core reads it as the nearest whole months. */
  expiryDays?: number;
  noticeDays?: number;
  expectedMonthlySales?: number;
  flagReasons?: ProgramFlagReasons;
  totalBudget?: number;
  budgetCap?: number;
  amount?: number;
}

/**
 * A stored request's payload cut back to what a new proposal takes. Core adds its own fields when
 * it saves one (such as `expectedPolicyVersion`), and refuses them when they are sent back.
 */
export function proposalPayload(type: ProgramRequestType, payload: unknown): ProgramPayload {
  const value = (payload ?? {}) as Record<string, unknown>;
  const kept = (key: string) =>
    typeof value[key] === 'number' ||
    (key === 'expiryMonths' && value[key] === null) ||
    (key === 'flagReasons' && !!value[key] && typeof value[key] === 'object');
  return Object.fromEntries(PROPOSAL_FIELDS[type].filter(kept).map((key) => [key, value[key]]));
}

/**
 * Whether the Owner can send a request again as it was: it never reached the blockchain, it is the
 * latest of its type, and the program is in a state that takes it (no program for a set-up, an
 * active one for the rest). An earn-rate change is left out: it needs the organization's slug typed
 * again (OCT-407), so the Owner sends it from "Change earn rate". `requests` is newest first, as
 * Core lists them.
 */
export function canResend(
  request: ChangeRequest,
  requests: ChangeRequest[],
  programStatus: string | null,
): boolean {
  if (request.requestType === 'UPDATE_EARN_RATE') return false;
  if (request.status !== 'APPROVED' || request.command?.status !== 'FAILED') return false;
  const latest = requests.find((other) => other.requestType === request.requestType);
  if (latest?.id !== request.id) return false;
  return request.requestType === 'PROVISION_PROGRAM'
    ? programStatus === null
    : programStatus === 'ACTIVE';
}

/**
 * A request that still blocks another of its type: one in review, one being applied, or one whose
 * outcome OctaP is still checking.
 */
export function isOpen(request: ChangeRequest): boolean {
  if (request.status === 'PENDING') return true;
  if (request.status !== 'APPROVED' || !request.command) return false;
  return ['PENDING', 'PROCESSING', 'UNKNOWN'].includes(request.command.status);
}

/** Whether a request open in `before` is closed in `now`: applied, rejected or failed since. */
export function closedSince(
  before: readonly ChangeRequest[] | undefined,
  now: readonly ChangeRequest[],
) {
  return !!before
    ?.filter(isOpen)
    .some((open) => now.some((request) => request.id === open.id && !isOpen(request)));
}

/**
 * Reloads what a closed request may have changed. Exact keys only: the organization's key is a
 * prefix of every query in it, the request list included, so a prefix match would reload the list,
 * which finds the same request closed again, without end.
 */
export function refreshAfterClose(cache: QueryClient, keys: readonly QueryKey[]) {
  for (const queryKey of keys) void cache.invalidateQueries({ queryKey, exact: true });
}

/** Where the organization's program is, from the Owner's first request to live. */
export type SetupStage = 'none' | 'review' | 'applying' | 'checking' | 'live';

/**
 * The program's stage from its terms (null without one) and the program requests, newest first. A
 * program that exists but isn't active yet is still being set up on the blockchain.
 */
export function setupStage(
  program: { status: string } | null | undefined,
  requests: ChangeRequest[] | undefined,
): SetupStage {
  if (program?.status === 'ACTIVE') return 'live';
  if (program) return 'applying';
  const setup = requests?.find((request) => request.requestType === 'PROVISION_PROGRAM');
  if (!setup || !isOpen(setup)) return 'none';
  if (setup.status === 'PENDING') return 'review';
  return setup.command?.status === 'UNKNOWN' ? 'checking' : 'applying';
}

/** The organization's state in one line, as the dashboard shows it. */
export const SETUP_LINES: Record<SetupStage, string> = {
  get none() {
    return t('settings.program.approvedPointsRulesNotSetYet');
  },
  get review() {
    return t('settings.program.approvedPointsRulesWaitingForOctap');
  },
  get applying() {
    return t('settings.program.approvedPointsRulesBeingSetUp');
  },
  get checking() {
    return t('settings.program.approvedPointsRulesBeingCheckedBy');
  },
  get live() {
    return t('settings.program.live');
  },
};

/** Why OctaP reviews points rules, said once. */
export const REVIEW_REASON = () => t('settings.program.octapReviewsYourPointsRulesBefore');

/**
 * Whether a request applied without a System Admin (OCT-406, OCT-407): a top-up within the cap, or a
 * change the Owner confirmed with the organization's slug. Core says so; `reviewReason` then says
 * which kind it was.
 */
export const appliedWithoutReview = (request: ChangeRequest) => request.appliedWithoutReview;

/**
 * The budget figures the Owner's cap and top-up forms need, from Core's budget read: what the program
 * is funded with so far (its set-up budget plus every top-up not known to have failed, which is what
 * the cap is checked against) and how much a top-up may still add without review.
 */
export function capFigures(budget: { budgetCap: number; topUpHeadroom: number }) {
  return {
    cap: budget.budgetCap,
    headroom: budget.topUpHeadroom,
    funded: budget.budgetCap - budget.topUpHeadroom,
  };
}

/**
 * Which way a new cap moves, and so which flow it takes: a higher cap waits for a System Admin, a
 * lower one applies once the Owner confirms it. Null when the figure isn't one Core takes: the same
 * cap, or below what the program is already funded with.
 */
export function capDirection(
  next: number,
  figures: { cap: number; funded: number },
): 'raise' | 'lower' | null {
  if (next === figures.cap || next < figures.funded) return null;
  return next > figures.cap ? 'raise' : 'lower';
}

/*
 * Points and sales (core #153, "help the Owner choose the cap"). Owners think in sales, the budget
 * is in points: a member's purchase of `vnd` earns `floor(vnd / pointValueVnd) × earnBps / 10000`
 * points. Only members'
 * purchases earn, so the figures below are about member sales, not the shop's whole turnover.
 *
 * Why these sizes (the budget is for the program's whole life and never resets; core's
 * issuance-budget guide):
 * - Budget, about a month of points: it is the chain's hard limit, there so a bug or a wrong amount
 *   can't issue points without end. A month keeps that exposure to a month's worth, and the 80%
 *   warning then comes roughly six days before it runs dry, time to top up.
 * - Cap, about a year: top-ups up to it apply without review, so the Owner refills on their own and
 *   comes back to OctaP about once a year, when the program has a year of real figures.
 * - A higher cap, what is funded plus six months at the real pace: the request goes to review, and
 *   six months of evidence is what a System Admin can judge it on.
 * - A top-up, about a month at the real pace, as the budget itself.
 */

/** Points the given sales earn at `bps` with points worth `pointValueVnd`. */
export const pointsForSales = (vnd: number, bps: number, pointValueVnd = 1) =>
  monthlyPointsFor(vnd, bps, pointValueVnd);

/**
 * The sales that earn `points` at `bps` with points worth `pointValueVnd`, or null at a 0% rate
 * (nothing earns points).
 */
export const salesForPoints = (points: number, bps: number, pointValueVnd = 1) =>
  bps > 0 ? Math.round((points * pointValueVnd * 10_000) / bps) : null;

/** Rounds up to a figure that reads well: 2 significant digits, at least 1,000. */
export function roundUpNicely(value: number): number {
  if (value <= 1_000) return 1_000;
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return Math.ceil(value / step) * step;
}

/** How many days the earned points are averaged over for the pace. */
export const PACE_DAYS = 30;

/** Points of about one month at `pointsPerDay`. */
const MONTH_DAYS = 30;

/**
 * A top-up to suggest: about a month of points at the recent pace, as the budget itself, but never
 * more than fits under the cap. Null without a pace or without room.
 */
export function suggestedTopUp(headroom: number, pointsPerDay: number | null): number | null {
  if (!pointsPerDay || pointsPerDay <= 0 || headroom <= 0) return null;
  return Math.min(headroom, roundUpNicely(pointsPerDay * MONTH_DAYS));
}

/** Months of points at the current pace that a suggested higher cap adds to what is funded. */
export const SUGGESTED_CAP_MONTHS = 6;

/**
 * A higher cap to suggest: what is funded plus `SUGGESTED_CAP_MONTHS` of points at the pace of the
 * last `PACE_DAYS`. Null without a pace, or when the current cap already leaves that much room, since
 * then there is nothing to raise yet.
 */
export function suggestedCap(
  figures: { cap: number; funded: number },
  pointsPerDay: number | null,
): number | null {
  if (!pointsPerDay || pointsPerDay <= 0) return null;
  const suggestion = roundUpNicely(
    figures.funded + pointsPerDay * MONTH_DAYS * SUGGESTED_CAP_MONTHS,
  );
  return suggestion > figures.cap ? suggestion : null;
}

/** About how many months of top-ups at `pointsPerDay` the room under the cap allows. */
export const monthsOfHeadroom = (headroom: number, pointsPerDay: number) =>
  Math.floor(headroom / (pointsPerDay * MONTH_DAYS));

/**
 * About how many days until members have earned everything up to the cap, at `pointsPerDay`: what
 * is left in the budget plus what can still be topped up. Null without a pace.
 */
export function daysUntilCap(
  remaining: number,
  headroom: number,
  pointsPerDay: number | null,
): number | null {
  if (!pointsPerDay || pointsPerDay <= 0) return null;
  return Math.floor((remaining + headroom) / pointsPerDay);
}

/** Core's words for a refusal the Owner can act on: they name the program, the cap or the figures. */
const ACTIONABLE = /program|budget|cap|top-up|earn rate|earn-rate|funded|slug|review|code/i;

/**
 * How far the Owner may raise the cap at once, without review, with a code from their sign-in email:
 * at most this many times the current cap, once a day per program. Core's
 * `SELF_SERVE_CAP_RAISE_FACTOR`; Core checks it, so this only decides what the dialog offers.
 */
export const SELF_SERVE_CAP_RAISE_FACTOR = 2;

/** Whether a new cap is a raise the Owner can apply at once with an email code. */
export const selfServeRaise = (budgetCap: number | null, currentCap: number) =>
  budgetCap !== null &&
  budgetCap > currentCap &&
  budgetCap <= currentCap * SELF_SERVE_CAP_RAISE_FACTOR;

/**
 * What a program dialog says when Core refuses a change, in the same voice as the rest of the
 * screen. Core's own sentence is kept where it tells the Owner what to do (a 409, or a 400 about the
 * cap or the figures, such as how much still fits under the cap), with its numbers grouped; anything
 * else gets a plain sentence by status instead of a technical one.
 */
export function refusalMessage(error: unknown): string {
  const status = (error as { status?: unknown } | null)?.status;
  const raw = error instanceof Error ? error.message.trim() : '';
  const grouped = raw.replace(/\d{4,}/g, (digits) => points().format(Number(digits)));
  const sentence = grouped && !/[.!?]$/.test(grouped) ? `${grouped}.` : grouped;
  if (status === 409 || (status === 400 && ACTIONABLE.test(raw))) return sentence;
  if (status === 400) return t('settings.program.octapCouldNotAcceptTheseFigures');
  if (status === 403) return t('settings.program.onlyTheOrganizationsOwnerCanChange');
  if (status === 402) return t('settings.program.seePlanBilling', { sentence });
  if (status === 404) return t('settings.program.theProgramWasNotFoundReload');
  return t('settings.program.octapCouldntBeReachedSoNothing');
}

/**
 * The Owner's program set-up as four steps (program-setup plan §4.2, §7.1–7.4): what a point is worth
 * and the % back, how long points last and the notice period, the expected scale with the budget and
 * cap it suggests, then a review that reads as the System Admin will read it. The bands are Core's
 * own (`checkProgramTerms` in `@octap/contracts`), so the console, the admin review and Core never
 * disagree. Plain functions with no React, so `node --test` can check them.
 */

export const SETUP_STEPS = ['points', 'expiry', 'scale', 'review'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const STEP_LABELS: Record<SetupStep, string> = {
  get points() {
    return t('settings.program.points');
  },
  get expiry() {
    return t('settings.program.expiry');
  },
  get scale() {
    return t('settings.program.scale');
  },
  get review() {
    return t('settings.program.review');
  },
};

/** Which step asks for each number, so a flag or a refusal shows where it can be fixed. */
const STEP_OF: Record<ProgramTerm, SetupStep> = {
  earnRate: 'points',
  topLevelEarnRate: 'points',
  pointValue: 'points',
  pointExpiry: 'expiry',
  noticeDays: 'expiry',
  budget: 'scale',
  budgetCap: 'scale',
  expectedMonthlySales: 'scale',
};

/** Points that never expire, as the expiry field holds it. */
export const NEVER = 'never';

/** What the Owner has typed, as text. `budget` and `cap` left empty take the suggestion. */
export interface SetupDraft {
  pointValue: string;
  percent: string;
  /** Whole months, or `NEVER`. */
  expiry: string;
  noticeDays: string;
  /** Members' orders a month. */
  orders: string;
  /** A member's average order, in ₫. */
  averageOrder: string;
  budget: string;
  cap: string;
  /** The Owner's reason for each flag, by its code. */
  reasons: ProgramFlagReasons;
}

export const EMPTY_DRAFT: SetupDraft = {
  pointValue: '1',
  percent: '',
  expiry: String(POINT_EXPIRY_MONTHS.default),
  noticeDays: String(NOTICE_DAYS.default),
  orders: '',
  averageOrder: '',
  budget: '',
  cap: '',
  reasons: {},
};

/** The draft read as numbers: `undefined` where the text isn't a number of that kind. */
export interface SetupNumbers {
  pointValueVnd?: number;
  earnBps?: number;
  /** `null`: never expire. */
  expiryMonths?: number | null;
  noticeDays?: number;
  expectedMonthlySales?: number;
  totalBudget?: number;
  budgetCap?: number;
}

const orUndefined = (value: number | null) => value ?? undefined;

/** A budget of about a month of points and a cap of about a year, from the Owner's scale. */
export function suggestedScale(
  expectedMonthlySales: number | undefined,
  earnBps: number | undefined,
  pointValueVnd: number | undefined,
): { totalBudget: number; budgetCap: number } | null {
  if (!expectedMonthlySales || !earnBps || !pointValueVnd) return null;
  const month = monthlyPointsFor(expectedMonthlySales, earnBps, pointValueVnd);
  if (month <= 0) return null;
  return { totalBudget: roundUpNicely(month), budgetCap: roundUpNicely(month * 12) };
}

/** Reads the draft; an empty budget or cap is the suggestion. */
export function setupNumbers(draft: SetupDraft): SetupNumbers {
  const orders = wholeNumber(draft.orders);
  const averageOrder = wholeNumber(draft.averageOrder);
  const sales =
    orders !== null && averageOrder !== null && Number.isSafeInteger(orders * averageOrder)
      ? orders * averageOrder
      : undefined;
  const pointValueVnd = orUndefined(wholeNumber(draft.pointValue));
  const earnBps = orUndefined(bpsFromPercent(draft.percent));
  const suggestion = suggestedScale(sales, earnBps, pointValueVnd);
  const expiry = draft.expiry.trim();
  return {
    pointValueVnd,
    earnBps,
    expiryMonths: expiry === NEVER ? null : orUndefined(wholeNumber(expiry)),
    noticeDays: orUndefined(wholeNumber(draft.noticeDays)),
    expectedMonthlySales: sales,
    totalBudget: draft.budget.trim()
      ? orUndefined(wholeNumber(draft.budget))
      : suggestion?.totalBudget,
    budgetCap: draft.cap.trim() ? orUndefined(wholeNumber(draft.cap)) : suggestion?.budgetCap,
  };
}

/** What the Owner has to fix on a step before going on, in the order the step asks. */
export function stepProblems(step: SetupStep, numbers: SetupNumbers): string[] {
  const missing: string[] = [];
  if (step === 'points') {
    if (numbers.pointValueVnd === undefined)
      missing.push(t('settings.program.enterWhatOnePointIsWorth'));
    if (numbers.earnBps === undefined) missing.push(t('settings.program.enterABackSuchAs3'));
  }
  if (step === 'expiry') {
    if (numbers.expiryMonths === undefined)
      missing.push(t('settings.program.chooseHowLongPointsLast'));
    if (numbers.noticeDays === undefined)
      missing.push(t('settings.program.enterTheNoticePeriodInDays'));
  }
  if (step === 'scale') {
    if (numbers.expectedMonthlySales === undefined)
      missing.push(t('settings.program.enterMembersOrdersAMonthAnd'));
    else if (numbers.totalBudget === undefined)
      missing.push(t('settings.program.enterABudgetOfAtLeast'));
    else if (numbers.budgetCap === undefined)
      missing.push(t('settings.program.enterABudgetCapOfAt'));
  }
  const blocks = checkProgramTerms(termsDraft(numbers)).blocks.filter(
    (block) => STEP_OF[block.term] === step,
  );
  return [...missing, ...blocks.map((block) => `${block.message}.`)];
}

/** The numbers Core checks, leaving out what isn't filled in yet. */
export function termsDraft(numbers: SetupNumbers): ProgramTermsDraft {
  return Object.fromEntries(
    Object.entries(numbers).filter(([, value]) => value !== undefined),
  ) as ProgramTermsDraft;
}

/** The flags raised so far, each with the step that asks for its number. */
export function setupFlags(numbers: SetupNumbers): (ProgramTermWarning & { step: SetupStep })[] {
  return checkProgramTerms(termsDraft(numbers)).warnings.map((warning) => ({
    ...warning,
    step: STEP_OF[warning.term],
  }));
}

/** Core takes a flag reason of 1–500 characters. */
export const FLAG_REASON_MAX = 500;

const hasReason = (reasons: ProgramFlagReasons, code: ProgramTermWarningCode) => {
  const reason = reasons[code]?.trim() ?? '';
  return reason.length > 0 && reason.length <= FLAG_REASON_MAX;
};

/** Whether the Owner may go on from `step`: nothing to fix, and a reason for each flag on it. */
export function stepReady(step: SetupStep, draft: SetupDraft): boolean {
  const numbers = setupNumbers(draft);
  const steps = step === 'review' ? SETUP_STEPS : [step];
  return steps.every(
    (each) =>
      stepProblems(each, numbers).length === 0 &&
      setupFlags(numbers)
        .filter((flag) => flag.step === each)
        .every((flag) => hasReason(draft.reasons, flag.code)),
  );
}

/** "A 100,000 ₫ purchase earns 3,000 points, worth 3,000 ₫ off", for the points step. */
export function earnExample(
  numbers: SetupNumbers,
  purchase = 100_000,
): { points: number; worth: number } | null {
  if (numbers.earnBps === undefined || numbers.pointValueVnd === undefined) return null;
  const points = pointsForPurchaseAmount(purchase, numbers.earnBps, numbers.pointValueVnd);
  return { points, worth: points * numbers.pointValueVnd };
}

/** How many days a number of points lasts at the Owner's scale, or null without one. */
export function daysOfPoints(points: number | undefined, numbers: SetupNumbers): number | null {
  if (
    points === undefined ||
    numbers.expectedMonthlySales === undefined ||
    numbers.earnBps === undefined ||
    numbers.pointValueVnd === undefined
  )
    return null;
  return daysCovered(
    points,
    monthlyPointsFor(numbers.expectedMonthlySales, numbers.earnBps, numbers.pointValueVnd),
  );
}

/** The plain-language summary, the same lines the System Admin reads. Empty until it is complete. */
export function setupSummary(numbers: SetupNumbers): string[] {
  if (
    numbers.earnBps === undefined ||
    numbers.pointValueVnd === undefined ||
    numbers.expiryMonths === undefined
  )
    return [];
  return programSummaryLines({
    earnBps: numbers.earnBps,
    pointValueVnd: numbers.pointValueVnd,
    expiryMonths: numbers.expiryMonths,
    noticeDays: numbers.noticeDays,
    totalBudget: numbers.totalBudget,
    budgetCap: numbers.budgetCap,
    expectedMonthlySales: numbers.expectedMonthlySales,
  });
}

/** Core takes a request reason of 1–1000 characters. */
const REASON_MAX = 1000;

/**
 * What the set-up request sends: the numbers, a reason for each flag they raise (and no other), and
 * a request reason the console writes itself, the summary and one line per flag (plan §7.1).
 */
export function setupRequest(draft: SetupDraft) {
  const numbers = setupNumbers(draft);
  const flags = setupFlags(numbers);
  const flagReasons = Object.fromEntries(
    flags.map((flag) => [flag.code, draft.reasons[flag.code]!.trim()]),
  ) as ProgramFlagReasons;
  const lines = [
    ...setupSummary(numbers),
    ...flags.map((flag) =>
      t('settings.program.flagMessageOwnersReasonValue', {
        message: flag.message,
        value: flagReasons[flag.code],
      }),
    ),
  ].join('\n');
  return {
    requestType: 'PROVISION_PROGRAM' as const,
    reason: lines.length > REASON_MAX ? `${lines.slice(0, REASON_MAX - 1)}…` : lines,
    payload: {
      earnBps: numbers.earnBps!,
      pointValueVnd: numbers.pointValueVnd!,
      expiryMonths: numbers.expiryMonths!,
      noticeDays: numbers.noticeDays!,
      totalBudget: numbers.totalBudget!,
      budgetCap: numbers.budgetCap!,
      expectedMonthlySales: numbers.expectedMonthlySales!,
      ...(flags.length ? { flagReasons } : {}),
    },
  };
}

const groupedNumber = () => numberFormat();

/**
 * A draft from a set-up the System Admin rejected, so the Owner changes what was asked and sends it
 * again. The scale is asked again: Core keeps only the monthly sales, not orders × average order. The
 * budget and cap are kept as typed figures.
 */
export function draftFromRequest(payload: unknown): SetupDraft {
  const value = (payload ?? {}) as Record<string, unknown>;
  const number = (key: string) => (typeof value[key] === 'number' ? (value[key] as number) : null);
  const text = (key: string, fallback: string) => {
    const n = number(key);
    return n === null ? fallback : groupedNumber().format(n);
  };
  const months = number('expiryMonths');
  const days = number('expiryDays');
  const reasons =
    value.flagReasons && typeof value.flagReasons === 'object'
      ? (value.flagReasons as ProgramFlagReasons)
      : {};
  return {
    pointValue: text('pointValueVnd', EMPTY_DRAFT.pointValue),
    percent: number('earnBps') === null ? '' : percentFromBps(number('earnBps')!).replace('%', ''),
    expiry:
      value.expiryMonths === null
        ? NEVER
        : months !== null
          ? String(months)
          : days !== null
            ? String(Math.round(days / 30.4375))
            : EMPTY_DRAFT.expiry,
    noticeDays: text('noticeDays', EMPTY_DRAFT.noticeDays),
    orders: '',
    averageOrder: '',
    budget: text('totalBudget', ''),
    cap: text('budgetCap', ''),
    reasons: { ...reasons },
  };
}

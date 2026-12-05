import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { ConsoleChangeRequest } from '@octap/internal-sdk';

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
  PROVISION_PROGRAM: 'Set up the program',
  UPDATE_EARN_RATE: 'Change the earn rate',
  BUDGET_TOP_UP: 'Top up the budget',
  PROGRAM_CAP_CHANGE: 'Change the budget cap',
};

/** Core's limits for each term (`program-terms.ts`). */
export const LIMITS = {
  /** The earn rate as a percent of the purchase: 0 to 100, in steps of 0.01 (one basis point). */
  percent: { min: 0, max: 100 },
  expiryDays: { min: 1, max: 3650 },
};

const points = new Intl.NumberFormat('en-US');

/** Basis points as a percent, such as 500 as "5%" and 125 as "1.25%". */
export function percentFromBps(bps: number): string {
  return `${Number((bps / 100).toFixed(2))}%`;
}

/**
 * A percent typed by the Owner as basis points, or null when it isn't one Core accepts: 0 to 100,
 * at most two decimals.
 */
export function bpsFromPercent(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const bps = Math.round(Number(trimmed) * 100);
  return bps >= LIMITS.percent.min * 100 && bps <= LIMITS.percent.max * 100 ? bps : null;
}

/** A positive whole number typed by the Owner, or null. Spaces and thousands commas are fine. */
export function wholeNumber(text: string, min = 1, max = Number.MAX_SAFE_INTEGER): number | null {
  const cleaned = text.replace(/[\s,]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

/** Points a purchase earns at `bps`, as Core's chain computes them: rounded down. */
export function pointsForPurchase(purchase: number, bps: number): number {
  return Math.floor((purchase * bps) / 10_000);
}

/** What a request asks for, in a line. */
export function requestSummary(type: ProgramRequestType, payload: unknown): string {
  const value = (payload ?? {}) as Record<string, unknown>;
  const number = (key: string) => (typeof value[key] === 'number' ? (value[key] as number) : null);
  if (type === 'BUDGET_TOP_UP') {
    const amount = number('amount');
    return amount === null ? 'Add to the budget' : `Add ${points.format(amount)} points`;
  }
  if (type === 'PROGRAM_CAP_CHANGE') {
    const cap = number('budgetCap');
    const before = number('expectedBudgetCap');
    if (cap === null) return 'New budget cap';
    const verb = before === null ? 'Set' : cap > before ? 'Raise' : 'Lower';
    return `${verb} the budget cap to ${points.format(cap)} points`;
  }
  const earnBps = number('earnBps');
  const rate = earnBps === null ? null : `${percentFromBps(earnBps)} earn rate`;
  if (type === 'UPDATE_EARN_RATE') return rate ? `New ${rate}` : 'New earn rate';
  const parts = [
    rate,
    number('expiryDays') === null
      ? null
      : `points last ${points.format(number('expiryDays')!)} days`,
    number('totalBudget') === null ? null : `${points.format(number('totalBudget')!)} point budget`,
    number('budgetCap') === null ? null : `capped at ${points.format(number('budgetCap')!)} points`,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Program terms';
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
  if (request.status === 'PENDING') return { label: 'Waiting for review', tone: 'waiting' };
  if (request.status === 'REJECTED') return { label: 'Rejected', tone: 'problem' };
  if (request.status === 'CANCELLED') return { label: 'Cancelled', tone: 'muted' };
  const command = request.command;
  // A cap change has no chain step: approved (or confirmed by the Owner) means it is in force.
  if (!command)
    return {
      label: request.requestType === 'PROGRAM_CAP_CHANGE' ? 'Applied' : 'Approved',
      tone: 'done',
    };
  switch (command.status) {
    case 'PENDING':
    case 'PROCESSING':
      return {
        label: 'Being applied',
        tone: 'working',
        detail: appliedWithoutReview(request)
          ? 'OctaP is applying it on the blockchain.'
          : 'Approved. OctaP is setting it up on the blockchain.',
      };
    case 'SUBMITTED':
      return { label: 'Applied', tone: 'done' };
    case 'FAILED':
      return {
        label: 'Not applied',
        tone: 'problem',
        detail: 'Nothing reached the blockchain, so nothing changed. You can request it again.',
      };
    case 'UNKNOWN':
      return {
        label: 'Being checked',
        tone: 'waiting',
        detail:
          "It may have partly reached the blockchain. OctaP is checking it, so don't request it again yet.",
      };
  }
}

/** The fields Core takes when each request is proposed. */
const PROPOSAL_FIELDS: Record<ProgramRequestType, readonly string[]> = {
  PROVISION_PROGRAM: ['earnBps', 'expiryDays', 'totalBudget', 'budgetCap'],
  UPDATE_EARN_RATE: ['earnBps'],
  BUDGET_TOP_UP: ['amount'],
  PROGRAM_CAP_CHANGE: ['budgetCap'],
};

/** What a program request sends as its payload. */
export interface ProgramPayload {
  earnBps?: number;
  expiryDays?: number;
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
  return Object.fromEntries(
    PROPOSAL_FIELDS[type]
      .filter((key) => typeof value[key] === 'number')
      .map((key) => [key, value[key]]),
  );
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
  none: 'Approved. Points rules not set yet',
  review: 'Approved. Points rules waiting for OctaP review',
  applying: 'Approved. Points rules being set up',
  checking: 'Approved. Points rules being checked by OctaP',
  live: 'Live',
};

/** Why OctaP reviews points rules, said once. */
export const REVIEW_REASON =
  "OctaP reviews your points rules before they go live, because they're published on a public ledger and can't be undone.";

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
 * is in points: a member's purchase of `vnd` earns `vnd × earnBps / 10000` points. Only members'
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

/** Points the given sales earn at `bps`. */
export const pointsForSales = (vnd: number, bps: number) => Math.floor((vnd * bps) / 10_000);

/** The sales that earn `points` at `bps`, or null at a 0% rate (nothing earns points). */
export const salesForPoints = (points: number, bps: number) =>
  bps > 0 ? Math.round((points * 10_000) / bps) : null;

/** Rounds up to a figure that reads well: 2 significant digits, at least 1,000. */
export function roundUpNicely(value: number): number {
  if (value <= 1_000) return 1_000;
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return Math.ceil(value / step) * step;
}

/**
 * What the set-up form fills in from the sales the Owner expects a month: a budget for about one
 * month of points and a cap for about twelve. The Owner can still change both.
 */
export function suggestedBudgets(monthlySales: number, bps: number) {
  const month = pointsForSales(monthlySales, bps);
  if (month <= 0) return null;
  return { totalBudget: roundUpNicely(month), budgetCap: roundUpNicely(month * 12) };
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
const ACTIONABLE = /program|budget|cap|top-up|earn rate|earn-rate|funded|slug|review/i;

/**
 * What a program dialog says when Core refuses a change, in the same voice as the rest of the
 * screen. Core's own sentence is kept where it tells the Owner what to do (a 409, or a 400 about the
 * cap or the figures, such as how much still fits under the cap), with its numbers grouped; anything
 * else gets a plain sentence by status instead of a technical one.
 */
export function refusalMessage(error: unknown): string {
  const status = (error as { status?: unknown } | null)?.status;
  const raw = error instanceof Error ? error.message.trim() : '';
  const grouped = raw.replace(/\d{4,}/g, (digits) => points.format(Number(digits)));
  const sentence = grouped && !/[.!?]$/.test(grouped) ? `${grouped}.` : grouped;
  if (status === 409 || (status === 400 && ACTIONABLE.test(raw))) return sentence;
  if (status === 400) return 'OctaP could not accept these figures. Check them and try again.';
  if (status === 403) return "Only the organization's Owner can change the program.";
  if (status === 402) return `${sentence} See Plan & Billing.`;
  if (status === 404) return 'The program was not found. Reload the page and try again.';
  return "OctaP couldn't be reached, so nothing changed. Try again in a moment.";
}

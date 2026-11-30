import type { ConsoleChangeRequest } from '@octap/internal-sdk';

/**
 * The loyalty program's terms and the requests that change them (OCT-348). The Owner proposes
 * them; a System Admin approves or rejects; Core's worker then applies them on Sui. Plain
 * functions with no React, so `node --test` can check them.
 */

export type ChangeRequest = ConsoleChangeRequest;

export const PROGRAM_REQUEST_TYPES = [
  'PROVISION_PROGRAM',
  'UPDATE_EARN_RATE',
  'BUDGET_TOP_UP',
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
  const earnBps = number('earnBps');
  const rate = earnBps === null ? null : `${percentFromBps(earnBps)} earn rate`;
  if (type === 'UPDATE_EARN_RATE') return rate ? `New ${rate}` : 'New earn rate';
  const parts = [
    rate,
    number('expiryDays') === null
      ? null
      : `points last ${points.format(number('expiryDays')!)} days`,
    number('totalBudget') === null ? null : `${points.format(number('totalBudget')!)} point budget`,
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
  if (!command) return { label: 'Approved', tone: 'done' };
  switch (command.status) {
    case 'PENDING':
    case 'PROCESSING':
      return {
        label: 'Being applied',
        tone: 'working',
        detail: 'Approved. OctaP is setting it up on the blockchain.',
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
  PROVISION_PROGRAM: ['earnBps', 'expiryDays', 'totalBudget'],
  UPDATE_EARN_RATE: ['earnBps'],
  BUDGET_TOP_UP: ['amount'],
};

/**
 * A stored request's payload cut back to what a new proposal takes. Core adds its own fields when
 * it saves one (such as `expectedPolicyVersion`), and refuses them when they are sent back.
 */
export function proposalPayload(
  type: ProgramRequestType,
  payload: unknown,
): { earnBps?: number; expiryDays?: number; totalBudget?: number; amount?: number } {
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
 * active one for the rest). `requests` is newest first, as Core lists them.
 */
export function canResend(
  request: ChangeRequest,
  requests: ChangeRequest[],
  programStatus: string | null,
): boolean {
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

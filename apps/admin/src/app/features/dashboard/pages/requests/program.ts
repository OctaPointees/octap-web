import {
  checkProgramTerms,
  programSummaryLines,
  type ProgramFlagReasons,
  type ProgramTermsDraft,
} from '@octap/contracts';

/**
 * Program requests (OCT-348): the terms an Owner proposes for their loyalty program, in plain words
 * for the System Admin reviewing them. Only a set-up and a higher budget cap wait for review now: a
 * top-up within the cap (OCT-406) and an earn-rate change or lower cap the Owner confirmed (OCT-407)
 * arrive already approved, and show here as history.
 */

export const PROGRAM_REQUEST_TYPES = [
  'PROVISION_PROGRAM',
  'UPDATE_EARN_RATE',
  'BUDGET_TOP_UP',
  'PROGRAM_CAP_CHANGE',
  'UPDATE_POINT_VALUE',
  'UPDATE_POINT_EXPIRY',
  'UPDATE_NOTICE_PERIOD',
];

export const isProgramRequestType = (type: string) => PROGRAM_REQUEST_TYPES.includes(type);

const points = new Intl.NumberFormat('en-US');

/** Basis points as a percent of the purchase, such as 500 as "5%". */
export const percentFromBps = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;

/** Each proposed term, labelled, in the order a reviewer reads them. */
export function programTerms(type: string, payload: unknown): { label: string; value: string }[] {
  const value = (payload ?? {}) as Record<string, unknown>;
  const number = (key: string) => (typeof value[key] === 'number' ? (value[key] as number) : null);
  const terms: { label: string; value: string }[] = [];
  const earnBps = number('earnBps');
  if (earnBps !== null)
    terms.push({
      label: type === 'UPDATE_EARN_RATE' ? 'New earn rate' : 'Earn rate',
      value: `${percentFromBps(earnBps)} of each purchase (${points.format(earnBps)} bps)`,
    });
  const pointValue = number('pointValueVnd');
  if (pointValue !== null)
    terms.push({ label: '1 point is worth', value: `${points.format(pointValue)} ₫` });
  const expiryMonths = number('expiryMonths');
  const expiryDays = number('expiryDays');
  if (value.expiryMonths === null) terms.push({ label: 'Points last', value: 'Never expire' });
  else if (expiryMonths !== null)
    terms.push({ label: 'Points last', value: `${expiryMonths} months` });
  else if (expiryDays !== null)
    terms.push({ label: 'Points last', value: `${points.format(expiryDays)} days` });
  const noticeDays = number('noticeDays');
  if (noticeDays !== null) terms.push({ label: 'Notice for changes', value: `${noticeDays} days` });
  const totalBudget = number('totalBudget');
  if (totalBudget !== null)
    terms.push({ label: 'Budget', value: `${points.format(totalBudget)} points` });
  const budgetCap = number('budgetCap');
  if (budgetCap !== null)
    terms.push({
      label: type === 'PROGRAM_CAP_CHANGE' ? 'New budget cap' : 'Budget cap',
      value: `${points.format(budgetCap)} points`,
    });
  const amount = number('amount');
  if (amount !== null)
    terms.push({ label: 'Add to budget', value: `${points.format(amount)} points` });
  return terms;
}

/** The terms in one line, for the requests table. */
export const programSummary = (type: string, payload: unknown) =>
  programTerms(type, payload)
    .map(({ label, value }) => `${label}: ${value.split(' (')[0].split(', ')[0]}`)
    .join('; ');

/**
 * What each proposed term is today, by the label `programTerms` gives it, so a reviewer sees now
 * against requested. Terms with nothing to compare (a first set-up) are left out.
 */
export function currentTerms(
  program: { earnBps: number; expiryDays: number; initialBudget: number; budgetCap: number } | null,
  budget: { remaining: number; capacity: number } | null,
): Record<string, string> {
  const now: Record<string, string> = {};
  if (program) {
    now['Earn rate'] = now['New earn rate'] = percentFromBps(program.earnBps);
    now['Points last'] = `${points.format(program.expiryDays)} days`;
    now['Budget'] = `${points.format(program.initialBudget)} points`;
    now['New budget cap'] = `${points.format(program.budgetCap)} points`;
  }
  if (budget)
    now['Add to budget'] =
      `${points.format(budget.remaining)} left of ${points.format(budget.capacity)}`;
  return now;
}

/** How many days of earning the budget usage looks back over. */
export const BURN_WINDOW_DAYS = 30;

/**
 * What a System Admin weighs a higher cap against: what the program is funded with (set-up budget
 * plus applied top-ups), how much of it members have earned, what is left, and how fast points were
 * earned over the last `BURN_WINDOW_DAYS`, with when the current and the requested cap would be
 * reached at that pace: the question a higher cap really asks. `earned` is the
 * window's earned points from the organization analytics; null when it couldn't be read.
 */
export function capUsage(
  budget: { capacity: number; remaining: number; budgetCap: number },
  earned: number | null,
  requestedCap: number | null = null,
): { label: string; value: string }[] {
  const issued = Math.max(0, budget.capacity - budget.remaining);
  const rows = [
    { label: 'Funded', value: `${points.format(budget.capacity)} points` },
    {
      label: 'Issued',
      value: `${points.format(issued)} points${
        budget.capacity ? ` (${Math.round((issued / budget.capacity) * 100)}%)` : ''
      }`,
    },
    { label: 'Remaining', value: `${points.format(budget.remaining)} points` },
  ];
  if (earned === null) return [...rows, { label: 'Burn rate', value: 'Unavailable' }];
  const perDay = earned / BURN_WINDOW_DAYS;
  rows.push({
    label: 'Burn rate',
    value: `${points.format(Math.round(perDay))} points a day (last ${BURN_WINDOW_DAYS} days)`,
  });
  if (perDay <= 0)
    return [
      ...rows,
      { label: 'Cap reached', value: 'Not at this pace: no points earned in that time' },
    ];
  // What is left to issue under a cap: the cap minus what members were already given.
  const daysUnder = (cap: number) => Math.floor(Math.max(0, cap - issued) / perDay);
  rows.push({
    label: 'Current cap reached',
    value: `In about ${points.format(daysUnder(budget.budgetCap))} days at that rate`,
  });
  if (requestedCap !== null)
    rows.push({
      label: 'Requested cap reached',
      value: `In about ${points.format(daysUnder(requestedCap))} days at that rate`,
    });
  return rows;
}

/**
 * A program request that applied with no System Admin (OCT-406, OCT-407): a top-up within the cap,
 * or an earn-rate change or lower cap the Owner confirmed. Core records no reviewer for those.
 */
export const appliedWithoutReview = (request: {
  requestType: string;
  status: string;
  reviewedById: string | null;
}) =>
  isProgramRequestType(request.requestType) &&
  request.status === 'APPROVED' &&
  request.reviewedById === null;

/** The sales that earn `points` at `bps`: what a budget or cap means to a merchant. */
export const salesForPoints = (points: number, bps: number) =>
  bps > 0 ? Math.round((points * 10_000) / bps) : null;

/**
 * A set-up as the reviewer reads it (program-setup plan §2.2): the summary a member would
 * understand, each number outside the usual band with the Owner's reason beside it, and the Owner's
 * estimate of members' sales a month. The bands are Core's own (`checkProgramTerms`), so the flags
 * here are the ones the Owner saw. No flag: approve fast. A flag: read the reason, or reject asking
 * for a change.
 */
export function programSetupReview(payload: unknown): {
  summary: string[];
  flags: { message: string; reason: string | null }[];
  estimate: number | null;
} {
  const value = (payload ?? {}) as Record<string, unknown>;
  const number = (key: string) =>
    typeof value[key] === 'number' ? (value[key] as number) : undefined;
  const earnBps = number('earnBps');
  if (earnBps === undefined) return { summary: [], flags: [], estimate: null };
  // A set-up sent in days before months counts as the nearest whole months, as Core reads it.
  const days = number('expiryDays');
  const expiryMonths =
    value.expiryMonths === null
      ? null
      : (number('expiryMonths') ?? (days !== undefined ? Math.round(days / 30.4375) : undefined));
  const draft: ProgramTermsDraft = {
    earnBps,
    pointValueVnd: number('pointValueVnd') ?? 1,
    expiryMonths,
    noticeDays: number('noticeDays'),
    totalBudget: number('totalBudget'),
    budgetCap: number('budgetCap') ?? number('totalBudget'),
    expectedMonthlySales: number('expectedMonthlySales'),
  };
  const reasons =
    value.flagReasons && typeof value.flagReasons === 'object'
      ? (value.flagReasons as ProgramFlagReasons)
      : {};
  return {
    summary:
      expiryMonths === undefined
        ? []
        : programSummaryLines({
            ...draft,
            earnBps,
            pointValueVnd: draft.pointValueVnd!,
            expiryMonths,
          }),
    flags: checkProgramTerms(draft).warnings.map((warning) => ({
      message: warning.message,
      reason: reasons[warning.code] ?? null,
    })),
    estimate: draft.expectedMonthlySales ?? null,
  };
}

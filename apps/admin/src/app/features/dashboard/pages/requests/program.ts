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
  const expiryDays = number('expiryDays');
  if (expiryDays !== null)
    terms.push({
      label: 'Points last',
      value: `${points.format(expiryDays)} days, fixed once the program exists`,
    });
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
 * earned over the last `BURN_WINDOW_DAYS`, with how long the rest lasts at that pace. `earned` is the
 * window's earned points from the organization analytics; null when it couldn't be read.
 */
export function capUsage(
  budget: { capacity: number; remaining: number },
  earned: number | null,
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
  rows.push({
    label: 'Lasts',
    value:
      perDay > 0
        ? `About ${points.format(Math.floor(budget.remaining / perDay))} days at that rate`
        : 'No points earned in that time',
  });
  return rows;
}

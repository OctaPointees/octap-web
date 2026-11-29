/**
 * Program requests (OCT-348): the terms an Owner proposes for their loyalty program, in plain words
 * for the System Admin reviewing them. Approving one queues Core's worker, which applies it on Sui.
 */

export const PROGRAM_REQUEST_TYPES = ['PROVISION_PROGRAM', 'UPDATE_EARN_RATE', 'BUDGET_TOP_UP'];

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
  const amount = number('amount');
  if (amount !== null)
    terms.push({ label: 'Add to budget', value: `${points.format(amount)} points` });
  return terms;
}

/** The terms in one line, for the requests table. */
export const programSummary = (type: string, payload: unknown) =>
  programTerms(type, payload)
    .map(({ label, value }) => `${label}: ${value.split(' (')[0].split(',')[0]}`)
    .join('; ');

/**
 * What each proposed term is today, by the label `programTerms` gives it, so a reviewer sees now
 * against requested. Terms with nothing to compare (a first set-up) are left out.
 */
export function currentTerms(
  program: { earnBps: number; expiryDays: number; initialBudget: number } | null,
  budget: { remaining: number; capacity: number } | null,
): Record<string, string> {
  const now: Record<string, string> = {};
  if (program) {
    now['Earn rate'] = now['New earn rate'] = percentFromBps(program.earnBps);
    now['Points last'] = `${points.format(program.expiryDays)} days`;
    now['Budget'] = `${points.format(program.initialBudget)} points`;
  }
  if (budget)
    now['Add to budget'] =
      `${points.format(budget.remaining)} left of ${points.format(budget.capacity)}`;
  return now;
}

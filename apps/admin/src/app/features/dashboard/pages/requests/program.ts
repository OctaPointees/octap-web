import {
  checkProgramTerms,
  type ProgramFlagReasons,
  type ProgramTermsDraft,
} from '@octap/contracts';
import { numberFormat, t } from '@octap/shared/i18n';
import { programSummaryText, programTermText } from '@octap/shared/program-terms';
import { countOf } from '@/utils/count';

/**
 * Program requests: the terms an Owner proposes for their loyalty program, in plain words
 * for the System Admin reviewing them. Only a set-up and a higher budget cap wait for review now: a
 * top-up within the cap and an earn-rate change or lower cap the Owner confirmed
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

const points = () => numberFormat();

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
      label:
        type === 'UPDATE_EARN_RATE'
          ? t('requests.program.newEarnRate')
          : t('requests.program.earnRate'),
      value: t('requests.program.earnbpsOfEachPurchaseEarnbps2Bps', {
        earnBps: percentFromBps(earnBps),
        earnBps2: points().format(earnBps),
      }),
    });
  const pointValue = number('pointValueVnd');
  if (pointValue !== null)
    terms.push({
      label: t('requests.program.onePointIsWorth'),
      value: `${points().format(pointValue)} ₫`,
    });
  const expiryMonths = number('expiryMonths');
  const expiryDays = number('expiryDays');
  if (value.expiryMonths === null)
    terms.push({
      label: t('requests.program.pointsLast'),
      value: t('requests.program.neverExpire'),
    });
  else if (expiryMonths !== null)
    terms.push({ label: t('requests.program.pointsLast'), value: countOf(expiryMonths, 'month') });
  else if (expiryDays !== null)
    terms.push({
      label: t('requests.program.pointsLast'),
      value: countOf(expiryDays, 'day'),
    });
  const noticeDays = number('noticeDays');
  if (noticeDays !== null)
    terms.push({
      label: t('requests.program.noticeForChanges'),
      value: countOf(noticeDays, 'day'),
    });
  const totalBudget = number('totalBudget');
  if (totalBudget !== null)
    terms.push({
      label: t('requests.program.budget'),
      value: countOf(totalBudget, 'point'),
    });
  const budgetCap = number('budgetCap');
  if (budgetCap !== null)
    terms.push({
      label:
        type === 'PROGRAM_CAP_CHANGE'
          ? t('requests.program.newBudgetCap')
          : t('requests.program.budgetCap'),
      value: countOf(budgetCap, 'point'),
    });
  const amount = number('amount');
  if (amount !== null)
    terms.push({
      label: t('requests.program.addToBudget'),
      value: countOf(amount, 'point'),
    });
  return terms;
}

/** The terms as short lines, for the requests table: the value without its explanation. */
export const programSummaryTerms = (type: string, payload: unknown) =>
  programTerms(type, payload).map(
    ({ label, value }) => `${label}: ${value.split(' (')[0].split(', ')[0]}`,
  );

/**
 * How long points last, from the two fields Core describes the expiry with (`describeExpiryMs`):
 * months for a program set up in months, days only for an older day-based one, and both null when
 * points never expire. Null then, so each screen says "never" in its own words.
 */
export function expiryCount(expiry: {
  expiryMonths?: number | null;
  expiryDays?: number | null;
}): string | null {
  if (expiry.expiryMonths != null) return countOf(expiry.expiryMonths, 'month');
  if (expiry.expiryDays != null) return countOf(expiry.expiryDays, 'day');
  return null;
}

/**
 * What each proposed term is today, by the label `programTerms` gives it, so a reviewer sees now
 * against requested. Terms with nothing to compare (a first set-up) are left out.
 */
export function currentTerms(
  program: {
    earnBps: number;
    expiryMonths: number | null;
    expiryDays: number | null;
    initialBudget: number;
    budgetCap: number;
  } | null,
  budget: { remaining: number; capacity: number } | null,
): Record<string, string> {
  const now: Record<string, string> = {};
  if (program) {
    now[t('requests.program.earnRate')] = now[t('requests.program.newEarnRate')] = percentFromBps(
      program.earnBps,
    );
    now[t('requests.program.pointsLast')] =
      expiryCount(program) ?? t('requests.program.neverExpire');
    now[t('requests.program.budget')] = countOf(program.initialBudget, 'point');
    now[t('requests.program.newBudgetCap')] = countOf(program.budgetCap, 'point');
  }
  if (budget)
    now[t('requests.program.addToBudget')] = t('requests.program.remainingLeftOfCapacity', {
      remaining: points().format(budget.remaining),
      capacity: points().format(budget.capacity),
    });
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
    { label: t('requests.program.funded'), value: countOf(budget.capacity, 'point') },
    {
      label: t('requests.program.issued'),
      value: `${countOf(issued, 'point')}${
        budget.capacity ? ` (${Math.round((issued / budget.capacity) * 100)}%)` : ''
      }`,
    },
    {
      label: t('requests.program.remaining'),
      value: countOf(budget.remaining, 'point'),
    },
  ];
  if (earned === null)
    return [
      ...rows,
      { label: t('requests.program.burnRate'), value: t('requests.program.unavailable') },
    ];
  const perDay = earned / BURN_WINDOW_DAYS;
  rows.push({
    label: t('requests.program.burnRate'),
    value: t('requests.program.valuePointsADayLastBurn', {
      value: points().format(Math.round(perDay)),
      BURN_WINDOW_DAYS: BURN_WINDOW_DAYS,
    }),
  });
  if (perDay <= 0)
    return [
      ...rows,
      {
        label: t('requests.program.capReached'),
        value: t('requests.program.notAtThisPaceNoPoints'),
      },
    ];
  // What is left to issue under a cap: the cap minus what members were already given.
  const daysUnder = (cap: number) => Math.floor(Math.max(0, cap - issued) / perDay);
  rows.push({
    label: t('requests.program.currentCapReached'),
    value: t('requests.program.inAboutValueDaysAtThat', {
      value: points().format(daysUnder(budget.budgetCap)),
    }),
  });
  if (requestedCap !== null)
    rows.push({
      label: t('requests.program.requestedCapReached'),
      value: t('requests.program.inAboutValueDaysAtThat', {
        value: points().format(daysUnder(requestedCap)),
      }),
    });
  return rows;
}

/**
 * A program request that applied with no System Admin: a top-up within the cap,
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

/**
 * The earn rate per đồng of sales: the % back counts whole point-values, so a point worth 1.000 ₫
 * at 5% back is earned by every 20.000 ₫ spent, not every 20 ₫.
 */
export const salesBps = (program: { earnBps: number; pointValueVnd: number }) =>
  program.pointValueVnd > 0 ? program.earnBps / program.pointValueVnd : null;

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
        : programSummaryText({
            ...draft,
            earnBps,
            pointValueVnd: draft.pointValueVnd!,
            expiryMonths,
          }),
    flags: checkProgramTerms(draft).warnings.map((warning) => ({
      message: programTermText(warning, draft),
      reason: reasons[warning.code] ?? null,
    })),
    estimate: draft.expectedMonthlySales ?? null,
  };
}

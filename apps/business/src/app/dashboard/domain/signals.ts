/**
 * What the dashboards read from the request log and the budget: plain functions, with only the
 * translation imported, so `node --test` can check them.
 */
import { t } from '@octap/shared/i18n';

/** Core's route template for an earn, as the request log groups calls. */
export const EARN_ROUTE = '/v1/credits/earn';

interface RouteStats {
  method: string;
  route: string;
  succeeded: number;
}

interface CallStats {
  clientErrors: number;
  serverErrors: number;
}

/**
 * The "first API call" step: done once the server has earned points through OctaP, not when any key
 * made any call (a balance read or a refused earn proves nothing about the integration). The request
 * log keeps 30 days, which is the window this looks at.
 */
export function firstEarnState(summary: { byRoute: RouteStats[] } | undefined) {
  if (!summary) return 'unknown' as const;
  const earned = summary.byRoute.some(
    (row) => row.method === 'POST' && row.route === EARN_ROUTE && row.succeeded > 0,
  );
  return earned ? ('done' as const) : ('todo' as const);
}

/** Calls OctaP refused or failed on, or null before the request log answers. */
export const failedCalls = (totals: CallStats | undefined) =>
  totals ? totals.clientErrors + totals.serverErrors : null;

/**
 * What the Owner can do about the budget. A top-up within the cap applies at once, with no review;
 * only raising the cap goes to OctaP.
 */
export const budgetAction = (topUpHeadroom: number) =>
  topUpHeadroom > 0
    ? { label: t('dashboard.signals.topUpBudget'), reviewed: false }
    : { label: t('dashboard.signals.raiseTheCapReviewedByOctap'), reviewed: true };

/** The budget warning's advice, by how urgent it is and whether a top-up still fits. */
export function budgetAdvice(critical: boolean, topUpHeadroom: number) {
  const state = critical
    ? t('dashboard.signals.somePointsMaySoonBeRefused')
    : t('dashboard.signals.partOfTheBudgetIsRunning');
  const next =
    topUpHeadroom > 0
      ? t('dashboard.signals.anOwnerCanTopItUp')
      : t('dashboard.signals.theCapIsReachedAnOwner');
  return `${state} ${next}`;
}

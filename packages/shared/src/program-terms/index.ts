import {
  checkProgramTerms,
  daysCovered,
  formatPercent,
  formatPoints,
  formatVnd,
  monthlyPointsFor,
  NOTICE_DAYS,
  pointsForPurchaseAmount,
  type ProgramSummaryInput,
  type ProgramTermBlockCode,
  type ProgramTermsDraft,
  type ProgramTermWarningCode,
} from '@octap/contracts';
import { t } from '../i18n';

/**
 * A band's warning or refusal (`checkProgramTerms` in `@octap/contracts`) in the page's language.
 * Contracts write its `message` in English only, so the text is rebuilt here from its `code` and
 * the same numbers the check read. Shared by the console's set-up and the admin review.
 */
export function programTermText(
  item: { code: ProgramTermBlockCode | ProgramTermWarningCode; message: string },
  draft: ProgramTermsDraft,
): string {
  const { earnBps = 0, pointValueVnd = 1, totalBudget, budgetCap, expectedMonthlySales } = draft;
  const monthly =
    expectedMonthlySales === undefined
      ? 0
      : monthlyPointsFor(expectedMonthlySales, earnBps, pointValueVnd);
  const days = (points: number | undefined) =>
    points === undefined ? null : daysCovered(points, monthly);
  switch (item.code) {
    case 'NOTICE_DAYS_OUT_OF_RANGE':
      return t('program-terms.terms.NOTICE_DAYS_OUT_OF_RANGE', NOTICE_DAYS);
    case 'EARN_RATE_HIGH':
      return t('program-terms.terms.EARN_RATE_HIGH', { rate: formatPercent(earnBps) });
    case 'TOP_LEVEL_EARN_RATE_HIGH':
      return t('program-terms.terms.TOP_LEVEL_EARN_RATE_HIGH', {
        rate: formatPercent(
          Math.floor((earnBps * (draft.topLevelMultiplierBps ?? 10_000)) / 10_000),
        ),
      });
    case 'POINT_EXPIRY_SHORT':
      return t('program-terms.terms.POINT_EXPIRY_SHORT', { months: draft.expiryMonths });
    case 'BUDGET_UNDER_A_WEEK':
    case 'BUDGET_OVER_3_MONTHS':
      return t(`program-terms.terms.${item.code}`, { days: days(totalBudget) });
    case 'BUDGET_CAP_OVER_24_MONTHS':
      return t('program-terms.terms.BUDGET_CAP_OVER_24_MONTHS', {
        months: Math.round((days(budgetCap) ?? 0) / 30),
      });
    case 'EARN_RATE_OUT_OF_RANGE':
    case 'POINT_VALUE_OUT_OF_RANGE':
    case 'POINT_EXPIRY_OUT_OF_RANGE':
    case 'BUDGET_OUT_OF_RANGE':
    case 'BUDGET_CAP_OUT_OF_RANGE':
    case 'BUDGET_CAP_BELOW_BUDGET':
    case 'EXPECTED_SALES_OUT_OF_RANGE':
      return t(`program-terms.terms.${item.code}`);
    default:
      // A code newer than this console: Core's English words rather than nothing.
      return item.message;
  }
}

/** Core's reasons for a change it applied without a System Admin's review (`governance.repository`). */
const APPLIED_WITHOUT_REVIEW: Record<string, string> = {
  'Applied without review: within the budget cap': 'withinBudgetCap',
  'Applied without review: confirmed by the Owner': 'confirmedByOwner',
  'Applied without review: changed by the Owner after email verification': 'verifiedByOwner',
};

/** One of those reasons in the page's language; any other text as Core wrote it. */
export function appliedWithoutReviewText(reason: string): string {
  const key = APPLIED_WITHOUT_REVIEW[reason];
  return key ? t(`program-terms.appliedWithoutReview.${key}`) : reason;
}

/**
 * The plain-language summary of a program's terms, in the page's language: the same lines as
 * `programSummaryLines` in `@octap/contracts` (which writes English only), for the Owner's review
 * before sending and the System Admin's when deciding.
 */
export function programSummaryText(input: ProgramSummaryInput): string[] {
  const purchase = input.examplePurchase ?? 100_000;
  const points = pointsForPurchaseAmount(purchase, input.earnBps, input.pointValueVnd);
  const lines = [
    t('program-terms.summary.example', {
      purchase: formatVnd(purchase),
      points: formatPoints(points),
      worth: formatVnd(points * input.pointValueVnd),
      rate: formatPercent(input.earnBps),
      pointValue: formatVnd(input.pointValueVnd),
    }),
  ];
  if (checkProgramTerms({ earnBps: input.earnBps }).higherThanUsual)
    lines.push(t('program-terms.summary.higherThanUsual', { rate: formatPercent(input.earnBps) }));
  if (input.topLevelMultiplierBps !== undefined && input.topLevelMultiplierBps > 10_000)
    lines.push(
      t('program-terms.summary.topLevel', {
        rate: formatPercent(Math.floor((input.earnBps * input.topLevelMultiplierBps) / 10_000)),
      }),
    );
  lines.push(
    input.expiryMonths !== null
      ? t('program-terms.summary.expiresMonths', { count: input.expiryMonths })
      : input.expiryDays
        ? t('program-terms.summary.expiresDays', { count: input.expiryDays })
        : t('program-terms.summary.neverExpires'),
  );
  lines.push(t('program-terms.summary.notice', { count: input.noticeDays ?? NOTICE_DAYS.default }));
  if (input.totalBudget !== undefined) {
    const monthly =
      input.expectedMonthlySales !== undefined
        ? monthlyPointsFor(input.expectedMonthlySales, input.earnBps, input.pointValueVnd)
        : 0;
    const budgetDays = daysCovered(input.totalBudget, monthly);
    const capDays = input.budgetCap === undefined ? null : daysCovered(input.budgetCap, monthly);
    const budget = t(
      budgetDays === null ? 'program-terms.summary.budget' : 'program-terms.summary.budgetLasts',
      { points: formatPoints(input.totalBudget), days: budgetDays },
    );
    const cap =
      input.budgetCap === undefined
        ? ''
        : t(capDays === null ? 'program-terms.summary.cap' : 'program-terms.summary.capLasts', {
            points: formatPoints(input.budgetCap),
            days: capDays,
          });
    lines.push(`${budget}${cap}.`);
    if (input.expectedMonthlySales !== undefined)
      lines.push(
        t('program-terms.summary.expectedSales', {
          sales: formatVnd(input.expectedMonthlySales),
          most: formatVnd(monthly * input.pointValueVnd),
        }),
      );
  }
  return lines;
}

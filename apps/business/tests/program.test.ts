import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import {
  appliedWithoutReview,
  bpsFromPercent,
  capDirection,
  capFigures,
  canResend,
  closedSince,
  isOpen,
  percentFromBps,
  pointsForPurchase,
  proposalPayload,
  refreshAfterClose,
  requestState,
  setupStage,
  requestSummary,
  selfServeRaise,
  wholeNumber,
  type ChangeRequest,
} from '../src/app/settings/domain/program.ts';

/** A change request in review, changed by `parts`. */
function request(parts: Partial<ChangeRequest> = {}): ChangeRequest {
  return {
    id: 'r1',
    requestType: 'PROVISION_PROGRAM',
    status: 'PENDING',
    payload: { earnBps: 500, expiryDays: 365, totalBudget: 1_000_000 },
    requestedById: 'u1',
    requestReason: 'Launch',
    reviewReason: null,
    reviewedAt: null,
    createdAt: '2026-11-29T00:00:00.000Z',
    command: null,
    appliedWithoutReview: false,
    ...parts,
  };
}

const command = (status: NonNullable<ChangeRequest['command']>['status']) => ({
  operationId: 'op1',
  status,
  errorMessage: null,
  updatedAt: '2026-11-29T00:00:00.000Z',
});

describe('program terms (OCT-348)', () => {
  it('turns a typed percent into basis points, and refuses what Core would', () => {
    assert.equal(bpsFromPercent('5'), 500);
    assert.equal(bpsFromPercent('1.25'), 125);
    assert.equal(bpsFromPercent('0'), 0);
    assert.equal(bpsFromPercent('100'), 10_000);
    assert.equal(bpsFromPercent('100.01'), null);
    assert.equal(bpsFromPercent('1.255'), null);
    assert.equal(bpsFromPercent('-1'), null);
    assert.equal(bpsFromPercent('five'), null);
  });

  it('shows basis points as a percent and computes points like the chain', () => {
    assert.equal(percentFromBps(500), '5%');
    assert.equal(percentFromBps(125), '1.25%');
    assert.equal(pointsForPurchase(100_000, 500), 5_000);
    assert.equal(pointsForPurchase(999, 125), 12); // rounded down
  });

  it('reads whole numbers with thousands commas, within limits', () => {
    assert.equal(wholeNumber('1,000,000'), 1_000_000);
    assert.equal(wholeNumber('0'), null);
    assert.equal(wholeNumber('3651', 1, 3650), null);
    assert.equal(wholeNumber('1.5'), null);
  });

  it('describes what a request asks for', () => {
    assert.equal(
      requestSummary('PROVISION_PROGRAM', {
        earnBps: 500,
        expiryDays: 365,
        totalBudget: 1_000_000,
      }),
      '5% earn rate, points last 365 days, 1,000,000 point budget',
    );
    assert.equal(requestSummary('UPDATE_EARN_RATE', { earnBps: 250 }), 'New 2.5% earn rate');
    assert.equal(requestSummary('BUDGET_TOP_UP', { amount: 50_000 }), 'Add 50,000 points');
  });
});

describe('program request states (OCT-348)', () => {
  it('follows a request from review to the chain', () => {
    assert.equal(requestState(request()).label, 'Waiting for review');
    assert.equal(requestState(request({ status: 'REJECTED' })).tone, 'problem');
    assert.equal(
      requestState(request({ status: 'APPROVED', command: command('PROCESSING') })).label,
      'Being applied',
    );
    assert.equal(
      requestState(request({ status: 'APPROVED', command: command('SUBMITTED') })).label,
      'Applied',
    );
  });

  it("says a failed one can be asked again, and an unknown one can't yet", () => {
    assert.match(
      requestState(request({ status: 'APPROVED', command: command('FAILED') })).detail ?? '',
      /request it again/,
    );
    assert.match(
      requestState(request({ status: 'APPROVED', command: command('UNKNOWN') })).detail ?? '',
      /don't request it again/,
    );
  });

  it('lets only the latest failed request of its type be sent again', () => {
    const failed = request({ status: 'APPROVED', command: command('FAILED') });
    assert.equal(canResend(failed, [failed], null), true);
    assert.equal(canResend(failed, [failed], 'ACTIVE'), false); // a program exists now
    assert.equal(canResend(failed, [request({ id: 'r2' }), failed], null), false); // a newer one
    const topUp = { ...failed, requestType: 'BUDGET_TOP_UP', payload: { amount: 1 } };
    assert.equal(canResend(topUp, [topUp], 'ACTIVE'), true);
    const unknown = request({ status: 'APPROVED', command: command('UNKNOWN') });
    assert.equal(canResend(unknown, [unknown], null), false);
  });

  it('sends a request again with only the fields Core takes', () => {
    assert.deepEqual(
      proposalPayload('UPDATE_EARN_RATE', {
        earnBps: 750,
        expectedPolicyVersion: 2,
        previousEarnBps: 500,
      }),
      { earnBps: 750 },
    );
    assert.deepEqual(
      proposalPayload('PROVISION_PROGRAM', {
        earnBps: 500,
        expiryDays: 365,
        totalBudget: 10,
        extra: 1,
      }),
      { earnBps: 500, expiryDays: 365, totalBudget: 10 },
    );
  });

  it('keeps a request open while it is in review, being applied or being checked', () => {
    assert.equal(isOpen(request()), true);
    assert.equal(isOpen(request({ status: 'APPROVED', command: command('UNKNOWN') })), true);
    assert.equal(isOpen(request({ status: 'APPROVED', command: command('SUBMITTED') })), false);
    assert.equal(isOpen(request({ status: 'APPROVED', command: command('FAILED') })), false);
    assert.equal(isOpen(request({ status: 'REJECTED' })), false);
  });
});

describe('program setup stage (OCT-348)', () => {
  it('follows the set-up from no rules to live', () => {
    assert.equal(setupStage(null, []), 'none');
    assert.equal(setupStage(null, [request()]), 'review');
    assert.equal(
      setupStage(null, [request({ status: 'APPROVED', command: command('PROCESSING') })]),
      'applying',
    );
    assert.equal(
      setupStage(null, [request({ status: 'APPROVED', command: command('UNKNOWN') })]),
      'checking',
    );
    assert.equal(setupStage(null, [request({ status: 'REJECTED' })]), 'none');
    assert.equal(setupStage({ status: 'PROVISIONING' }, []), 'applying');
    assert.equal(setupStage({ status: 'ACTIVE' }, undefined), 'live');
  });
});

describe('program budget cap (OCT-406, OCT-407)', () => {
  const figures = capFigures({ budgetCap: 2_000_000, topUpHeadroom: 500_000 });

  it('reads what is funded from the cap and the headroom', () => {
    assert.deepEqual(figures, { cap: 2_000_000, headroom: 500_000, funded: 1_500_000 });
  });

  it('sends a higher cap to review and a lower one to confirmation, never below what is funded', () => {
    assert.equal(capDirection(3_000_000, figures), 'raise');
    assert.equal(capDirection(1_500_000, figures), 'lower');
    assert.equal(capDirection(1_499_999, figures), null);
    assert.equal(capDirection(2_000_000, figures), null);
  });

  it('describes a cap change and a set-up with a cap', () => {
    assert.equal(
      requestSummary('PROGRAM_CAP_CHANGE', { budgetCap: 3_000_000, expectedBudgetCap: 2_000_000 }),
      'Raise the budget cap to 3,000,000 points',
    );
    assert.equal(
      requestSummary('PROGRAM_CAP_CHANGE', { budgetCap: 1_000_000, expectedBudgetCap: 2_000_000 }),
      'Lower the budget cap to 1,000,000 points',
    );
    assert.match(
      requestSummary('PROVISION_PROGRAM', { earnBps: 500, totalBudget: 10, budgetCap: 20 }),
      /capped at 20 points$/,
    );
  });

  it('shows an applied cap change as applied, since it has no chain step', () => {
    const cap = request({
      requestType: 'PROGRAM_CAP_CHANGE',
      status: 'APPROVED',
      payload: { budgetCap: 5 },
    });
    assert.equal(requestState(cap).label, 'Applied');
  });

  it('tells a change applied without review from a reviewed one', () => {
    const confirmed = request({
      requestType: 'UPDATE_EARN_RATE',
      status: 'APPROVED',
      reviewReason: 'Applied without review: confirmed by the Owner',
      appliedWithoutReview: true,
      command: command('PROCESSING'),
    });
    assert.equal(appliedWithoutReview(confirmed), true);
    assert.doesNotMatch(requestState(confirmed).detail ?? '', /Approved/);
    assert.equal(appliedWithoutReview(request({ status: 'APPROVED', reviewReason: 'OK' })), false);
  });

  it("doesn't offer to resend an earn-rate change, which needs the slug typed again", () => {
    const failed = request({
      requestType: 'UPDATE_EARN_RATE',
      status: 'APPROVED',
      payload: { earnBps: 700 },
      command: command('FAILED'),
    });
    assert.equal(canResend(failed, [failed], 'ACTIVE'), false);
  });

  it('keeps the cap when a set-up is sent again', () => {
    assert.deepEqual(
      proposalPayload('PROVISION_PROGRAM', {
        earnBps: 1,
        expiryDays: 2,
        totalBudget: 3,
        budgetCap: 4,
      }),
      { earnBps: 1, expiryDays: 2, totalBudget: 3, budgetCap: 4 },
    );
  });
});

describe('points and sales (core #153)', () => {
  it('converts between points and sales at the earn rate', async () => {
    const { pointsForSales, salesForPoints } =
      await import('../src/app/settings/domain/program.ts');
    assert.equal(pointsForSales(1_000_000, 100), 10_000);
    assert.equal(salesForPoints(10_000, 100), 1_000_000);
    assert.equal(salesForPoints(10_000, 0), null);
  });

  it('suggests a higher cap of six months at the current pace, and says when the cap is reached', async () => {
    const { suggestedCap, daysUntilCap } = await import('../src/app/settings/domain/program.ts');
    assert.equal(suggestedCap({ cap: 2_000_000, funded: 1_500_000 }, 9_000), 3_200_000);
    assert.equal(suggestedCap({ cap: 2_000_000, funded: 1_500_000 }, null), null);
    assert.equal(suggestedCap({ cap: 9_000_000, funded: 1_500_000 }, 100), null); // room enough
    assert.equal(daysUntilCap(620_000, 500_000, 9_000), 124);
    assert.equal(daysUntilCap(620_000, 500_000, 0), null);
  });
});

describe('program refusals', () => {
  const refused = (status: number, message: string) =>
    Object.assign(new Error(message), { status });

  it("keeps Core's actionable sentence, with grouped numbers", async () => {
    const { refusalMessage } = await import('../src/app/settings/domain/program.ts');
    assert.equal(
      refusalMessage(
        refused(
          400,
          'The budget cap cannot go below the 1500000 points the program is already funded with',
        ),
      ),
      'The budget cap cannot go below the 1,500,000 points the program is already funded with.',
    );
    assert.equal(
      refusalMessage(
        refused(
          409,
          'Another budget top-up is still being applied or needs operator reconciliation',
        ),
      ),
      'Another budget top-up is still being applied or needs operator reconciliation.',
    );
  });

  it('passes on what is wrong with an email code', async () => {
    const { refusalMessage } = await import('../src/app/settings/domain/program.ts');
    assert.equal(
      refusalMessage(
        refused(400, 'That code is wrong or has expired. Check it, or ask for a new code.'),
      ),
      'That code is wrong or has expired. Check it, or ask for a new code.',
    );
  });

  it('says something plain for technical or unexpected failures', async () => {
    const { refusalMessage } = await import('../src/app/settings/domain/program.ts');
    assert.match(refusalMessage(refused(400, 'Unexpected request fields')), /could not accept/);
    assert.match(refusalMessage(refused(403, 'Forbidden')), /Owner/);
    assert.match(refusalMessage(new TypeError('Failed to fetch')), /couldn't be reached/);
  });
});

describe('top-up suggestion', () => {
  it('suggests about a month at the recent pace, never more than fits under the cap', async () => {
    const { suggestedTopUp } = await import('../src/app/settings/domain/program.ts');
    assert.equal(suggestedTopUp(500_000, 9_000), 270_000);
    assert.equal(suggestedTopUp(100_000, 9_000), 100_000);
    assert.equal(suggestedTopUp(0, 9_000), null);
    assert.equal(suggestedTopUp(500_000, null), null);
  });
});

describe('a program request closing', () => {
  const open = request({ id: 'r1', status: 'APPROVED', command: command('PROCESSING') });
  const applied = request({ id: 'r1', status: 'APPROVED', command: command('SUBMITTED') });

  it('is seen once, against the list before it', () => {
    assert.equal(closedSince([open], [applied]), true);
    assert.equal(closedSince([applied], [applied]), false);
    assert.equal(closedSince(undefined, [applied]), false);
    assert.equal(closedSince([open], [open]), false);
  });

  it('reloads the organization and budget, not the request list or other pages', () => {
    const cache = new QueryClient();
    const org = ['console', 'organization', 'org-1'];
    const keys = {
      organization: org,
      budget: [...org, 'budget'],
      requests: [...org, 'change-requests'],
      vouchers: [...org, 'vouchers'],
    };
    for (const key of Object.values(keys)) cache.setQueryData(key, {});
    refreshAfterClose(cache, [keys.organization, keys.budget]);
    const stale = (key: readonly unknown[]) => cache.getQueryState(key)?.isInvalidated;
    assert.equal(stale(keys.organization), true);
    assert.equal(stale(keys.budget), true);
    assert.equal(stale(keys.requests), false);
    assert.equal(stale(keys.vouchers), false);
  });
});

describe('raising the cap without review', () => {
  it('is offered for a raise up to twice the current cap', () => {
    assert.equal(selfServeRaise(2_000_000, 1_000_000), true);
    assert.equal(selfServeRaise(1_000_001, 1_000_000), true);
    assert.equal(selfServeRaise(2_000_001, 1_000_000), false);
  });

  it('is not offered for the same cap, a lower one or no figure', () => {
    assert.equal(selfServeRaise(1_000_000, 1_000_000), false);
    assert.equal(selfServeRaise(500_000, 1_000_000), false);
    assert.equal(selfServeRaise(null, 1_000_000), false);
  });
});

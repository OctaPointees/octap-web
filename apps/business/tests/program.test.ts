import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import {
  announcedChanges,
  appliedWithoutReview,
  bpsFromPercent,
  earnRateProblem,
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
  ruleChange,
  ruleEffectiveAt,
  ruleVersionSummary,
  valueInForce,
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
      '5% earn rate, points last 365 days, 1.000.000 point budget',
    );
    assert.equal(requestSummary('UPDATE_EARN_RATE', { earnBps: 250 }), 'New 2.5% earn rate');
    assert.equal(requestSummary('BUDGET_TOP_UP', { amount: 50_000 }), 'Add 50.000 points');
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
      /set the program up again/,
    );
    assert.match(
      requestState(
        request({ requestType: 'BUDGET_TOP_UP', status: 'APPROVED', command: command('FAILED') }),
      ).detail ?? '',
      /request it again/,
    );
    assert.match(
      requestState(request({ status: 'APPROVED', command: command('UNKNOWN') })).detail ?? '',
      /don't request it again/,
    );
  });

  it('lets only the latest failed request of its type be sent again', () => {
    const failed = request({ status: 'APPROVED', command: command('FAILED') });
    // A set-up needs the slug typed again (core #286): it is sent from the set-up form.
    assert.equal(canResend(failed, [failed], null), false);
    const topUp = { ...failed, requestType: 'BUDGET_TOP_UP', payload: { amount: 1 } };
    assert.equal(canResend(topUp, [topUp], 'ACTIVE'), true);
    assert.equal(canResend(topUp, [topUp], null), false); // no program to top up
    assert.equal(canResend(topUp, [{ ...topUp, id: 'r2' }, topUp], 'ACTIVE'), false); // a newer one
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
      'Raise the budget cap to 3.000.000 points',
    );
    assert.equal(
      requestSummary('PROGRAM_CAP_CHANGE', { budgetCap: 1_000_000, expectedBudgetCap: 2_000_000 }),
      'Lower the budget cap to 1.000.000 points',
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
      'The budget cap cannot go below the 1.500.000 points the program is already funded with.',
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
    assert.match(
      refusalMessage(refused(400, 'Unexpected request fields')),
      /didn't accept these figures/,
    );
    assert.match(refusalMessage(refused(403, 'Forbidden')), /Owner/);
    assert.match(refusalMessage(new TypeError('Failed to fetch')), /Couldn't reach OctaP/);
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

describe('changing the point value, the point expiry and the notice period', () => {
  const rules = { pointValueVnd: 10, expiryMonths: 12, expiryDays: null, noticeDays: 30 };

  it('applies a change good for members at once, and one that gives them less after the notice', () => {
    assert.deepEqual(ruleChange('UPDATE_POINT_VALUE', { value: '100' }, rules), {
      payload: { pointValueVnd: 100 },
      favourable: true,
    });
    assert.deepEqual(ruleChange('UPDATE_POINT_VALUE', { value: '5' }, rules), {
      payload: { pointValueVnd: 5 },
      favourable: false,
    });
    assert.deepEqual(ruleChange('UPDATE_NOTICE_PERIOD', { value: '60' }, rules), {
      payload: { noticeDays: 60 },
      favourable: true,
    });
    assert.deepEqual(ruleChange('UPDATE_POINT_EXPIRY', { value: '', never: true }, rules), {
      payload: { expiryMonths: null },
      favourable: true,
    });
    assert.deepEqual(ruleChange('UPDATE_POINT_EXPIRY', { value: '24' }, rules), {
      payload: { expiryMonths: 24 },
      favourable: true,
    });
  });

  it('refuses what Core would: out of its bands, or the value in force', () => {
    assert.ok('problem' in ruleChange('UPDATE_POINT_VALUE', { value: '0' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_POINT_VALUE', { value: '1000001' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_POINT_VALUE', { value: '10' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_NOTICE_PERIOD', { value: '29' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_NOTICE_PERIOD', { value: '91' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_POINT_EXPIRY', { value: '5' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_POINT_EXPIRY', { value: '12' }, rules));
    const never = { ...rules, expiryMonths: null };
    assert.ok('problem' in ruleChange('UPDATE_POINT_EXPIRY', { value: '', never: true }, never));
  });

  it('asks why points last under 12 months, and sends it as the flag reason', () => {
    assert.ok('problem' in ruleChange('UPDATE_POINT_EXPIRY', { value: '6' }, rules));
    assert.deepEqual(
      ruleChange('UPDATE_POINT_EXPIRY', { value: '6', flagReason: ' Seasonal shop ' }, rules),
      {
        payload: { expiryMonths: 6, flagReasons: { POINT_EXPIRY_SHORT: 'Seasonal shop' } },
        favourable: false,
      },
    );
  });

  it('weighs a program set up in days, and one whose points never expire', () => {
    const days = { ...rules, expiryMonths: null, expiryDays: 400 };
    assert.equal(
      (ruleChange('UPDATE_POINT_EXPIRY', { value: '12' }, days) as { favourable: boolean })
        .favourable,
      false,
    );
    assert.equal(
      (ruleChange('UPDATE_POINT_EXPIRY', { value: '24' }, days) as { favourable: boolean })
        .favourable,
      true,
    );
    const never = { ...rules, expiryMonths: null };
    assert.equal(
      (ruleChange('UPDATE_POINT_EXPIRY', { value: '36' }, never) as { favourable: boolean })
        .favourable,
      false,
    );
  });

  it('dates a change that gives members less exactly the notice period later', () => {
    const now = Date.parse('2026-12-21T00:00:00.000Z');
    assert.equal(ruleEffectiveAt(true, 30, now).toISOString(), '2026-12-21T00:00:00.000Z');
    assert.equal(ruleEffectiveAt(false, 30, now).toISOString(), '2027-01-20T00:00:00.000Z');
  });

  it('lists the rule changes, and never offers to send one again unconfirmed', () => {
    const value = request({
      requestType: 'UPDATE_POINT_VALUE',
      status: 'APPROVED',
      payload: { pointValueVnd: 100 },
      appliedWithoutReview: true,
    });
    assert.match(requestSummary('UPDATE_POINT_VALUE', value.payload), /1 point = 100/);
    assert.match(requestSummary('UPDATE_NOTICE_PERIOD', { noticeDays: 45 }), /45-day/);
    assert.equal(requestState(value).label, 'Confirmed');
    assert.equal(canResend(value, [value], 'ACTIVE'), false);
  });

  it('says what each version of the rules changed', () => {
    const version = {
      version: 2,
      change: 'NOTICE_PERIOD' as const,
      earnBps: 300,
      pointValueVnd: 1,
      expiryMonths: 12,
      expiryDays: null,
      noticeDays: 60,
      announcedAt: '2026-12-21T00:00:00.000Z',
      effectiveAt: '2026-12-21T00:00:00.000Z',
      favourable: true,
    };
    assert.match(ruleVersionSummary(version), /60-day notice/);
    assert.match(
      ruleVersionSummary({ ...version, change: 'POINT_EXPIRY', expiryMonths: null }),
      /never expire/i,
    );
  });
});

describe('cancelling an announced rule change', () => {
  const rules = {
    earnBps: 150,
    pointValueVnd: 80,
    expiryMonths: 12,
    expiryDays: null,
    noticeDays: 30,
  };

  it('finds the announced change of each rule, with its date', () => {
    assert.deepEqual(
      announcedChanges([
        { change: 'POINT_VALUE', effectiveAt: '2027-01-04T00:00:00.000Z' },
        { change: 'EARN_RATE', effectiveAt: '2027-01-10T00:00:00.000Z' },
      ]),
      {
        UPDATE_POINT_VALUE: '2027-01-04T00:00:00.000Z',
        UPDATE_EARN_RATE: '2027-01-10T00:00:00.000Z',
      },
    );
    assert.deepEqual(announcedChanges([]), {});
  });

  it('takes the value in force back when a change of that rule is announced', () => {
    assert.deepEqual(ruleChange('UPDATE_POINT_VALUE', { value: '80' }, rules, true), {
      payload: { pointValueVnd: 80 },
      favourable: true,
      cancels: true,
    });
    assert.deepEqual(ruleChange('UPDATE_NOTICE_PERIOD', { value: '30' }, rules, true), {
      payload: { noticeDays: 30 },
      favourable: true,
      cancels: true,
    });
    assert.deepEqual(ruleChange('UPDATE_POINT_EXPIRY', { value: '12' }, rules, true), {
      payload: { expiryMonths: 12 },
      favourable: true,
      cancels: true,
    });
    const never = { ...rules, expiryMonths: null };
    assert.deepEqual(ruleChange('UPDATE_POINT_EXPIRY', { value: '', never: true }, never, true), {
      payload: { expiryMonths: null },
      favourable: true,
      cancels: true,
    });
    assert.equal(earnRateProblem(150, 150, true), null);
  });

  it('still refuses the value in force when nothing of that rule is announced', () => {
    assert.ok('problem' in ruleChange('UPDATE_POINT_VALUE', { value: '80' }, rules, false));
    assert.ok('problem' in ruleChange('UPDATE_NOTICE_PERIOD', { value: '30' }, rules));
    assert.ok('problem' in ruleChange('UPDATE_POINT_EXPIRY', { value: '12' }, rules));
    assert.equal(earnRateProblem(150, 150), "That's the current earn rate.");
    assert.ok(earnRateProblem(0, 150, true));
    assert.equal(earnRateProblem(200, 150), null);
  });

  it('marks only the value in force as a cancel', () => {
    const other = ruleChange('UPDATE_POINT_VALUE', { value: '100' }, rules, true);
    assert.deepEqual(other, { payload: { pointValueVnd: 100 }, favourable: true });
  });

  it('prefills the value in force, but not points set to last in days', () => {
    assert.deepEqual(valueInForce('UPDATE_EARN_RATE', rules), { value: '1.5' });
    assert.deepEqual(valueInForce('UPDATE_POINT_VALUE', rules), { value: '80' });
    assert.deepEqual(valueInForce('UPDATE_NOTICE_PERIOD', rules), { value: '30' });
    assert.deepEqual(valueInForce('UPDATE_POINT_EXPIRY', rules), { value: '12' });
    assert.deepEqual(valueInForce('UPDATE_POINT_EXPIRY', { ...rules, expiryMonths: null }), {
      value: '',
      never: true,
    });
    assert.equal(
      valueInForce('UPDATE_POINT_EXPIRY', { ...rules, expiryMonths: null, expiryDays: 400 }),
      null,
    );
  });
});

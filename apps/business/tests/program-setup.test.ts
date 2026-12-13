import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  bpsFromPercent,
  daysOfPoints,
  pointsForPurchase,
  pointsForSales,
  salesForPoints,
  wholeNumber,
  proposalPayload,
  requestSummary,
  draftFromRequest,
  earnExample,
  EMPTY_DRAFT,
  NEVER,
  setupFlags,
  setupNumbers,
  setupRequest,
  setupSummary,
  stepProblems,
  stepReady,
  suggestedScale,
  type SetupDraft,
} from '../src/app/settings/domain/program.ts';

/**
 * 3% back, 1 point = 10 ₫, 12 months, 2,000 orders a month at 100,000 ₫. Unless given, the budget
 * and cap are the suggestion for those numbers, as if the Owner pressed "Use these".
 */
const draft = (changes: Partial<SetupDraft> = {}): SetupDraft => {
  const typed: SetupDraft = {
    ...EMPTY_DRAFT,
    pointValue: '10',
    percent: '3',
    orders: '2,000',
    averageOrder: '100,000',
    ...changes,
  };
  const numbers = setupNumbers(typed);
  const suggestion = suggestedScale(
    numbers.expectedMonthlySales,
    numbers.earnBps,
    numbers.pointValueVnd,
  );
  return {
    ...typed,
    budget: changes.budget ?? (suggestion ? String(suggestion.totalBudget) : ''),
    cap: changes.cap ?? (suggestion ? String(suggestion.budgetCap) : ''),
  };
};

describe('program set-up wizard', () => {
  it('starts at 1 point = 1 ₫, 12 months and a 30-day notice', () => {
    assert.deepEqual(setupNumbers(EMPTY_DRAFT), {
      pointValueVnd: 1,
      earnBps: undefined,
      expiryMonths: 12,
      noticeDays: 30,
      expectedMonthlySales: undefined,
      totalBudget: undefined,
      budgetCap: undefined,
    });
    assert.equal(stepReady('points', EMPTY_DRAFT), false);
  });

  it('shows what a purchase earns and what it is worth', () => {
    // 100,000 ₫ is 10,000 points-worth at 10 ₫ a point; 3% of that is 300 points, 3,000 ₫ off.
    assert.deepEqual(earnExample(setupNumbers(draft())), { points: 300, worth: 3_000 });
    assert.equal(earnExample(setupNumbers(draft({ percent: '' }))), null);
  });

  it('suggests a budget of about a month of points and a cap of about a year, from orders × average order', () => {
    const numbers = setupNumbers(draft());
    // 200,000,000 ₫ a month at 3% with 10 ₫ points: 600,000 points a month.
    assert.equal(numbers.expectedMonthlySales, 200_000_000);
    assert.deepEqual(suggestedScale(200_000_000, 300, 10), {
      totalBudget: 600_000,
      budgetCap: 7_200_000,
    });
    assert.equal(numbers.totalBudget, 600_000);
    assert.equal(numbers.budgetCap, 7_200_000);
    assert.equal(daysOfPoints(numbers.totalBudget, numbers), 30);
    // What the Owner types is what is sent; the suggestion never fills an empty field.
    assert.equal(setupNumbers(draft({ budget: '1,000,000' })).totalBudget, 1_000_000);
    const empty = setupNumbers(draft({ budget: '', cap: '' }));
    assert.equal(empty.totalBudget, undefined);
    assert.equal(empty.budgetCap, undefined);
    assert.deepEqual(stepProblems('scale', empty), ['Enter a budget of at least 1 point.']);
    assert.equal(suggestedScale(undefined, 300, 10), null);
  });

  it('refuses what Core refuses, on the step that asks for it', () => {
    assert.deepEqual(stepProblems('points', setupNumbers(draft({ percent: '60' }))), [
      'The % back must be more than 0% and at most 50%, in steps of 0.01%.',
    ]);
    assert.deepEqual(stepProblems('points', setupNumbers(draft({ percent: 'abc' }))), [
      'Enter a % back, such as 3, with at most two decimals.',
    ]);
    assert.deepEqual(stepProblems('expiry', setupNumbers(draft({ expiry: '48' }))), [
      'Points must never expire, or expire 6 to 36 whole months after they are earned.',
    ]);
    assert.deepEqual(stepProblems('expiry', setupNumbers(draft({ noticeDays: '20' }))), [
      'The notice period must be a whole number of days from 30 to 90.',
    ]);
    assert.deepEqual(stepProblems('scale', setupNumbers(draft({ cap: '100' }))), [
      'A budget cap cannot be below the budget.',
    ]);
    assert.deepEqual(stepProblems('scale', setupNumbers(draft({ orders: '' }))), [
      "Enter members' orders a month and their average order.",
    ]);
    // A refusal on another step doesn't hold this one.
    assert.deepEqual(stepProblems('points', setupNumbers(draft({ expiry: '48' }))), []);
  });

  it('never expire is a choice', () => {
    const numbers = setupNumbers(draft({ expiry: NEVER }));
    assert.equal(numbers.expiryMonths, null);
    assert.deepEqual(stepProblems('expiry', numbers), []);
    assert.equal(setupSummary(numbers)[1], 'Points never expire.');
  });

  it('a flag needs a reason before the Owner can go on, and only on its own step', () => {
    const high = draft({ percent: '15' });
    assert.deepEqual(
      setupFlags(setupNumbers(high)).map((flag) => [flag.code, flag.step]),
      [['EARN_RATE_HIGH', 'points']],
    );
    assert.equal(stepReady('points', high), false);
    assert.equal(stepReady('expiry', high), true);
    assert.equal(stepReady('points', { ...high, reasons: { EARN_RATE_HIGH: '   ' } }), false);
    assert.equal(
      stepReady('points', { ...high, reasons: { EARN_RATE_HIGH: 'x'.repeat(501) } }),
      false,
    );
    assert.equal(
      stepReady('points', { ...high, reasons: { EARN_RATE_HIGH: 'Launch month' } }),
      true,
    );
    // A short expiry is flagged on the expiry step.
    assert.deepEqual(
      setupFlags(setupNumbers(draft({ expiry: '6' }))).map((flag) => flag.step),
      ['expiry'],
    );
  });

  it('review is ready only when every step is', () => {
    assert.equal(stepReady('review', draft()), true);
    assert.equal(stepReady('review', draft({ orders: '' })), false);
    assert.equal(stepReady('review', draft({ percent: '15' })), false);
  });

  it('sends every number, a reason for each flag raised and no other, and a reason it writes itself', () => {
    const request = setupRequest(
      draft({
        percent: '15',
        reasons: { EARN_RATE_HIGH: ' Launch month ', POINT_EXPIRY_SHORT: 'stale' },
      }),
    );
    assert.equal(request.requestType, 'PROVISION_PROGRAM');
    assert.deepEqual(request.payload, {
      earnBps: 1_500,
      pointValueVnd: 10,
      expiryMonths: 12,
      noticeDays: 30,
      totalBudget: 3_000_000,
      budgetCap: 36_000_000,
      expectedMonthlySales: 200_000_000,
      flagReasons: { EARN_RATE_HIGH: 'Launch month' },
    });
    const lines = request.reason.split('\n');
    assert.match(lines[0], /^A member who spends 100.000 ₫ earns 1.500 points/);
    assert.match(lines.at(-1)!, /^Flag: 15% back is above 10%.*\. Owner's reason: Launch month$/);
    assert.ok(request.reason.length <= 1000);
    // No flag, no flagReasons.
    assert.equal('flagReasons' in setupRequest(draft()).payload, false);
  });

  it('a rejected set-up comes back as a draft to change and send again', () => {
    const sent = setupRequest(draft({ percent: '15', reasons: { EARN_RATE_HIGH: 'Launch' } }));
    assert.deepEqual(draftFromRequest(sent.payload), {
      pointValue: '10',
      percent: '15',
      expiry: '12',
      noticeDays: '30',
      orders: '',
      averageOrder: '',
      budget: '3.000.000',
      cap: '36.000.000',
      reasons: { EARN_RATE_HIGH: 'Launch' },
    });
    assert.equal(draftFromRequest({ earnBps: 125, expiryMonths: null }).expiry, NEVER);
    assert.equal(draftFromRequest({ earnBps: 125 }).percent, '1.25');
    // A request from before months: 365 days is 12 months.
    assert.equal(draftFromRequest({ expiryDays: 365 }).expiry, '12');
  });

  it('a set-up reads with its point value and months in the history, and is sent again as it was', () => {
    const { payload } = setupRequest(draft({ expiry: NEVER }));
    assert.equal(
      requestSummary('PROVISION_PROGRAM', payload),
      '3% earn rate, 1 point = 10 ₫, points never expire, 600.000 point budget, capped at 7.200.000 points',
    );
    assert.equal(
      requestSummary('PROVISION_PROGRAM', { earnBps: 300, expiryMonths: 24 }),
      '3% earn rate, points last 24 months',
    );
    const high = setupRequest(draft({ percent: '15', reasons: { EARN_RATE_HIGH: 'Launch' } }));
    // Core's own fields are left out; never and the flag reasons are kept.
    assert.deepEqual(
      proposalPayload('PROVISION_PROGRAM', {
        ...high.payload,
        expiryMonths: null,
        expectedStatus: 'NONE',
      }),
      { ...high.payload, expiryMonths: null },
    );
  });
});

describe('figures at a point value above 1 ₫ (the seed runs at 10 ₫ a point)', () => {
  it('a purchase earns on whole point-values, as Core does', () => {
    // 100,000 ₫ is 10,000 point-values; 15% of that is 1,500 points, not 15,000.
    assert.equal(pointsForPurchase(100_000, 1_500, 10), 1_500);
    assert.equal(pointsForPurchase(100_000, 1_500), 15_000);
    // A part of a point-value earns nothing.
    assert.equal(pointsForPurchase(99, 1_500, 10), 1);
  });

  it('points read back as the member purchases that earn them', () => {
    assert.equal(salesForPoints(1_500, 1_500, 10), 100_000);
    assert.equal(salesForPoints(3_000_000, 1_500, 10), 200_000_000);
    assert.equal(salesForPoints(1_500, 1_500), 10_000);
    assert.equal(salesForPoints(1_500, 0, 10), null);
    assert.equal(pointsForSales(200_000_000, 1_500, 10), 3_000_000);
  });
});

describe('numbers as Vietnamese Owners type them', () => {
  it('takes dots, commas or spaces as thousands', () => {
    for (const text of ['9.000.000', '9,000,000', '9 000 000', '9000000'])
      assert.equal(wholeNumber(text), 9_000_000, text);
    // A dot that isn't a thousands group is not a whole number.
    for (const text of ['1.5', '12.34', '1.000.00', '1,000.000', '.000'])
      assert.equal(wholeNumber(text), null, text);
  });

  it('takes a comma as the decimal mark in a %', () => {
    assert.equal(bpsFromPercent('0,5'), 50);
    assert.equal(bpsFromPercent('2,25'), 225);
    assert.equal(bpsFromPercent('1.5'), 150);
    assert.equal(bpsFromPercent('1,5,0'), null);
    assert.equal(bpsFromPercent('2,255'), null);
  });

  it('the wizard reads the dotted form', () => {
    assert.equal(
      setupNumbers(draft({ orders: '2.000', averageOrder: '100.000', percent: '3,5' }))
        .expectedMonthlySales,
      200_000_000,
    );
    assert.equal(setupNumbers(draft({ percent: '3,5' })).earnBps, 350);
  });
});

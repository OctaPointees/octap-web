import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  EARN_ROUTE,
  budgetAction,
  budgetAdvice,
  failedCalls,
  firstEarnState,
} from '../src/app/dashboard/domain/signals.ts';

const stats = (succeeded: number, clientErrors = 0, serverErrors = 0) => ({
  requests: succeeded + clientErrors + serverErrors,
  succeeded,
  clientErrors,
  serverErrors,
});

describe('firstEarnState (D-13)', () => {
  it('is unknown until the request log answers', () => {
    assert.equal(firstEarnState(undefined), 'unknown');
  });

  it('is done once an earn succeeded', () => {
    const byRoute = [{ method: 'POST', route: EARN_ROUTE, ...stats(1, 2) }];
    assert.equal(firstEarnState({ byRoute }), 'done');
  });

  it('stays to do for other calls, even successful ones', () => {
    const byRoute = [
      { method: 'GET', route: '/v1/members/:memberId/balance', ...stats(9) },
      { method: 'POST', route: '/v1/credits/redeem', ...stats(3) },
    ];
    assert.equal(firstEarnState({ byRoute }), 'todo');
  });

  it('stays to do when every earn was refused', () => {
    const byRoute = [{ method: 'POST', route: EARN_ROUTE, ...stats(0, 4, 1) }];
    assert.equal(firstEarnState({ byRoute }), 'todo');
  });
});

describe('failedCalls (D-13)', () => {
  it('counts client and server errors', () => {
    assert.equal(failedCalls(stats(10, 3, 2)), 5);
  });

  it('is null without an answer', () => {
    assert.equal(failedCalls(undefined), null);
  });
});

describe('budget wording (W-1/W-2)', () => {
  it('a top-up within the cap is the Owner’s own', () => {
    assert.deepEqual(budgetAction(5_000), { label: 'Top up budget', reviewed: false });
    assert.match(budgetAdvice(true, 5_000), /top it up/i);
    assert.doesNotMatch(budgetAdvice(true, 5_000), /ask OctaP/i);
  });

  it('only a full cap needs OctaP', () => {
    assert.deepEqual(budgetAction(0), {
      label: 'Raise the cap (reviewed by OctaP)',
      reviewed: true,
    });
    assert.match(budgetAdvice(false, 0), /ask OctaP to raise it/i);
  });

  it('says how urgent it is', () => {
    assert.match(budgetAdvice(true, 1), /may soon be refused/);
    assert.match(budgetAdvice(false, 1), /running low/);
  });
});

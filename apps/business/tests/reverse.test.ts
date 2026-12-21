import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { canReverse, reverseBody } from '../src/app/transactions/domain/reverse.ts';

describe('reversing a transaction from the console', () => {
  const earn = { transactionType: 'EARN', status: 'CONFIRMED' };

  it('offers Reverse to the Owner on a confirmed live earn or redemption only', () => {
    assert.equal(canReverse(earn, true), true);
    assert.equal(canReverse({ ...earn, transactionType: 'REDEEM' }, true), true);
    assert.equal(canReverse(earn, false), false);
    assert.equal(canReverse({ ...earn, status: 'PENDING' }, true), false);
    assert.equal(canReverse({ ...earn, transactionType: 'REVERSAL' }, true), false);
    assert.equal(canReverse({ ...earn, isSandbox: true }, true), false);
  });

  it('sends the reason, the note and the dialog key, or says what is missing', () => {
    assert.deepEqual(reverseBody('ORDER_CANCELLED', '', 'k-1'), {
      body: { idempotencyKey: 'k-1', reasonCode: 'ORDER_CANCELLED' },
    });
    assert.deepEqual(reverseBody('OTHER', ' Typo ', 'k-1'), {
      body: { idempotencyKey: 'k-1', reasonCode: 'OTHER', note: 'Typo' },
    });
    assert.ok('problem' in reverseBody(null, ''));
    assert.ok('problem' in reverseBody('OTHER', ''));
  });

  it('gives each reversal its own key', () => {
    const a = reverseBody('WRONG_ORDER', '');
    const b = reverseBody('WRONG_ORDER', '');
    assert.ok('body' in a && 'body' in b);
    assert.notEqual(a.body.idempotencyKey, b.body.idempotencyKey);
  });
});

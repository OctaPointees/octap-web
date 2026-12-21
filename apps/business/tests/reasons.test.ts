import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  disputeRejectReasonLabel,
  reasonBody,
  reasonProblem,
  reversalReasonLabel,
  reviewReasonLabel,
} from '../src/utils/reasons.ts';

describe('reasons picked from a list', () => {
  it('needs a reason, a note with Other, and a note of at most 500 characters', () => {
    assert.ok(reasonProblem(null, ''));
    assert.ok(reasonProblem('OTHER', '   '));
    assert.ok(reasonProblem('CUSTOMER_RETURN', 'x'.repeat(501)));
    assert.equal(reasonProblem('CUSTOMER_RETURN', ''), null);
    assert.equal(reasonProblem('OTHER', 'Paid twice at the counter'), null);
  });

  it('sends the note only when one was typed, trimmed', () => {
    assert.deepEqual(reasonBody('WRONG_ORDER', '  '), { reasonCode: 'WRONG_ORDER' });
    assert.deepEqual(reasonBody('OTHER', ' Paid twice '), {
      reasonCode: 'OTHER',
      note: 'Paid twice',
    });
  });

  it('labels each code in plain words, and an unknown one by its code', () => {
    assert.equal(reversalReasonLabel('CUSTOMER_RETURN'), 'Order returned');
    assert.equal(disputeRejectReasonLabel('ALREADY_CREDITED'), 'Already earned');
    assert.equal(reviewReasonLabel('DOCUMENTS_MISMATCH'), "Documents don't match");
    assert.equal(reviewReasonLabel('NEW_REASON'), 'New reason');
  });
});

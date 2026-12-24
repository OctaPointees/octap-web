import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  daysSince,
  disputeOutcome,
  disputeTraceKey,
  partnerTracePath,
  traceStepLabel,
} from '../src/app/features/dashboard/pages/partners/trace.ts';

describe('admin Trace and disputes', () => {
  it('links a key to the partner Trace tab, encoded', () => {
    assert.equal(partnerTracePath('org-1', 'a b/c'), '/partners/org-1/trace?key=a+b%2Fc');
  });

  it('traces the voucher copy first, then the line, then the fix', () => {
    const none = { voucherOwnershipId: null, transactionId: null, resultTransactionId: null };
    assert.equal(disputeTraceKey(none), null);
    assert.equal(disputeTraceKey({ ...none, resultTransactionId: 'fix' }), 'fix');
    assert.equal(
      disputeTraceKey({ ...none, transactionId: 'tx', resultTransactionId: 'fix' }),
      'tx',
    );
    assert.equal(
      disputeTraceKey({
        voucherOwnershipId: 'copy',
        transactionId: 'tx',
        resultTransactionId: null,
      }),
      'copy',
    );
  });

  it('says how a dispute ended, nothing while open', () => {
    assert.equal(disputeOutcome({ status: 'OPEN', resolution: null, rejectReason: null }), null);
    assert.equal(
      disputeOutcome({ status: 'RESOLVED', resolution: 'REVERSED', rejectReason: null }),
      'Reversed',
    );
    assert.equal(
      disputeOutcome({ status: 'REJECTED', resolution: null, rejectReason: 'SUSPECTED_FRAUD' }),
      'Rejected: suspected fraud',
    );
  });

  it('names steps, and an unknown one in words', () => {
    assert.equal(traceStepLabel('use'), 'Voucher used');
    assert.equal(traceStepLabel('new_step'), 'New step');
  });

  it('counts whole days, never below zero', () => {
    const now = Date.parse('2026-12-25T12:00:00Z');
    assert.equal(daysSince('2026-12-23T13:00:00Z', now), 1);
    assert.equal(daysSince('2026-12-26T00:00:00Z', now), 0);
  });
});

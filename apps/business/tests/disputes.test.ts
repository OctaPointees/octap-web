import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  disputeActions,
  disputeFix,
  disputeKindLabel,
  disputeState,
  readDisputeList,
  readPurchaseAmount,
  rejectedLine,
  waitingForPoints,
  type Dispute,
} from '../src/app/disputes/domain/disputes.ts';

function dispute(parts: Partial<Dispute> = {}): Dispute {
  return {
    id: 'd-1',
    kind: 'NOT_CREDITED',
    status: 'OPEN',
    organizationEndUserId: 'm-1',
    memberName: 'An',
    transactionId: null,
    voucherOwnershipId: null,
    orderReference: 'TC-1',
    purchasedOn: '2026-12-20',
    purchaseAmount: 250_000,
    note: null,
    resolution: null,
    rejectReason: null,
    rejectNote: null,
    resolveNote: null,
    resultTransactionId: null,
    resultVoucherOwnershipId: null,
    closedBy: null,
    createdAt: '2026-12-21T01:00:00.000Z',
    closedAt: null,
    ...parts,
  };
}

describe('the disputes inbox', () => {
  it('reads the list from ?status=, open by default', () => {
    assert.equal(readDisputeList(''), 'OPEN');
    assert.equal(readDisputeList('closed'), 'CLOSED');
    assert.equal(readDisputeList('nonsense'), 'OPEN');
  });

  it('names each kind in plain words', () => {
    assert.equal(disputeKindLabel('NOT_CREDITED'), "Didn't earn points");
    assert.equal(disputeKindLabel('NOT_ME'), 'Not made by the member');
  });

  it('fixes each kind the way Core does', () => {
    assert.equal(disputeFix(dispute()), 'credit');
    assert.equal(disputeFix(dispute({ kind: 'RETURNED', transactionId: 't-1' })), 'reverse');
    assert.equal(
      disputeFix(dispute({ kind: 'VOUCHER_BROKEN', voucherOwnershipId: 'v-1' })),
      'reissue',
    );
    assert.equal(disputeFix(dispute({ kind: 'NOT_ME', transactionId: 't-1' })), 'reverse');
    assert.equal(disputeFix(dispute({ kind: 'NOT_ME', voucherOwnershipId: 'v-1' })), 'reissue');
    assert.equal(disputeFix(dispute({ kind: 'RETURNED' })), null);
  });

  it('lets a Business Developer reject or mark handled, and keeps the fixes for the Owner', () => {
    const open = dispute({ kind: 'RETURNED', transactionId: 't-1' });
    assert.deepEqual(disputeActions(open, false), { reject: true, resolve: true, fix: null });
    assert.deepEqual(disputeActions(open, true), { reject: true, resolve: true, fix: 'reverse' });
    assert.deepEqual(disputeActions(dispute({ status: 'REJECTED' }), true), {
      reject: false,
      resolve: false,
      fix: null,
    });
  });

  it('waits for the points once an earn was sent, still offering reject and mark handled', () => {
    const sent = dispute({ resultTransactionId: 't-9' });
    assert.equal(waitingForPoints(sent), true);
    assert.equal(disputeState(sent).label, 'Points sent, waiting for confirmation');
    assert.deepEqual(disputeActions(sent, true), { reject: true, resolve: true, fix: null });
    assert.deepEqual(disputeActions(sent, false), { reject: true, resolve: true, fix: null });
    assert.equal(
      waitingForPoints(dispute({ status: 'RESOLVED', resultTransactionId: 't-9' })),
      false,
    );
  });

  it('says how a closed one ended', () => {
    assert.equal(
      disputeState(dispute({ status: 'RESOLVED', resolution: 'CREDITED' })).label,
      'Points added',
    );
    assert.equal(
      disputeState(dispute({ status: 'RESOLVED', resolution: 'HANDLED' })).label,
      'Handled',
    );
    assert.equal(disputeState(dispute({ status: 'REJECTED' })).label, 'Rejected');
  });

  it('says when the member reads only a general sentence for the reject reason', () => {
    assert.equal(rejectedLine(dispute({ rejectReason: 'ORDER_NOT_FOUND' })), 'Order not found');
    assert.match(rejectedLine(dispute({ rejectReason: 'SUSPECTED_FRAUD' }))!, /general sentence/);
    assert.equal(rejectedLine(dispute()), null);
  });

  it('reads the purchase amount in whole ₫, grouped as Vietnamese Owners type it', () => {
    assert.equal(readPurchaseAmount('250000'), 250_000);
    assert.equal(readPurchaseAmount('1.250.000'), 1_250_000);
    assert.equal(readPurchaseAmount('1,250,000'), 1_250_000);
    assert.equal(readPurchaseAmount('1.5'), null);
    assert.equal(readPurchaseAmount('0'), null);
    assert.equal(readPurchaseAmount(''), null);
  });
});

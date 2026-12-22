import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  disputeActions,
  disputeFix,
  disputeKindLabel,
  disputeState,
  openFor,
  orderHeldByOther,
  pointsFailed,
  readDisputeList,
  readPurchaseAmount,
  rejectReasonsFor,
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
    resultTransactionStatus: null,
    closedBy: null,
    closedByName: null,
    transaction: null,
    voucher: null,
    orderEarn: null,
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
    // The Developer is told an Owner can fix it, so they don't mark it handled instead.
    assert.deepEqual(disputeActions(open, false), {
      reject: true,
      resolve: true,
      fix: null,
      ownerCanFix: 'reverse',
    });
    assert.deepEqual(disputeActions(open, true), {
      reject: true,
      resolve: true,
      fix: 'reverse',
      ownerCanFix: null,
    });
    assert.deepEqual(disputeActions(dispute({ status: 'REJECTED' }), true), {
      reject: false,
      resolve: false,
      fix: null,
      ownerCanFix: null,
    });
  });

  it('offers nothing while the points are on their way, and everything again once they failed', () => {
    const sent = dispute({ resultTransactionId: 't-9', resultTransactionStatus: 'PENDING' });
    assert.equal(waitingForPoints(sent), true);
    assert.equal(disputeState(sent).label, 'Points sent, waiting for confirmation');
    assert.deepEqual(disputeActions(sent, true), {
      reject: false,
      resolve: false,
      fix: null,
      ownerCanFix: null,
    });
    assert.equal(waitingForPoints({ ...sent, resultTransactionStatus: 'AWAITING_BUDGET' }), true);
    const failed = { ...sent, resultTransactionStatus: 'FAILED' as const };
    assert.equal(waitingForPoints(failed), false);
    assert.equal(pointsFailed(failed), true);
    assert.equal(disputeState(failed).label, 'Adding points failed');
    assert.equal(disputeActions(failed, true).fix, 'credit');
    assert.equal(
      waitingForPoints(dispute({ status: 'RESOLVED', resultTransactionId: 't-9' })),
      false,
    );
  });

  it('offers no Add points when the order earned for another member', () => {
    const earn = {
      transactionId: 't-2',
      organizationEndUserId: 'm-2',
      memberName: 'Bình',
      sameMember: false,
      status: 'CONFIRMED' as const,
      pointsAmount: 25,
      receiptReference: 'TC-1',
      createdAt: '2026-12-20T03:00:00.000Z',
    };
    const held = dispute({ orderEarn: earn });
    assert.equal(orderHeldByOther(held), true);
    assert.equal(disputeActions(held, true).fix, null);
    assert.equal(orderHeldByOther(dispute({ orderEarn: { ...earn, sameMember: true } })), false);
    // The member's own earn for the order: no second one, and while it is on its way, no answers.
    const own = dispute({ orderEarn: { ...earn, sameMember: true, status: 'PENDING' } });
    assert.equal(waitingForPoints(own), true);
    assert.deepEqual(disputeActions(own, true), {
      reject: false,
      resolve: false,
      fix: null,
      ownerCanFix: null,
    });
    const confirmed = dispute({ orderEarn: { ...earn, sameMember: true } });
    assert.equal(waitingForPoints(confirmed), false);
    assert.equal(disputeActions(confirmed, true).fix, null);
  });

  it('offers only the reject reasons that fit the kind', () => {
    assert.deepEqual(rejectReasonsFor('VOUCHER_BROKEN'), [
      'AGAINST_TERMS',
      'SUSPECTED_FRAUD',
      'OTHER',
    ]);
    assert.ok(rejectReasonsFor('NOT_CREDITED').includes('ALREADY_CREDITED'));
    assert.ok(!rejectReasonsFor('RETURNED').includes('ALREADY_CREDITED'));
    assert.equal(rejectReasonsFor('NEW_KIND').length, 5);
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

describe('how long an open dispute waited', () => {
  const now = Date.parse('2026-12-22T12:00:00.000Z');
  it('says today, then whole days, and nothing once closed', () => {
    const open = (createdAt: string) => ({ status: 'OPEN' as const, createdAt });
    assert.equal(openFor(open('2026-12-22T01:00:00.000Z'), now)?.label, 'Open today');
    assert.deepEqual(openFor(open('2026-12-19T11:00:00.000Z'), now), {
      days: 3,
      label: 'Open for 3 days',
    });
    assert.equal(openFor({ status: 'REJECTED', createdAt: '2026-12-01T00:00:00.000Z' }, now), null);
  });
});

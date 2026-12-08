import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { readTraceKey, traceSearch, traceView, type Trace } from '../src/app/trace/domain/trace.ts';

const at = '2026-12-09T03:00:00.000Z';
const member = { id: 'm-1', externalMemberId: null, displayName: 'Lan' };
const request = {
  requestId: 'req-1',
  method: 'POST',
  route: '/v1/credits/earn',
  path: '/v1/credits/earn',
  statusCode: 201,
  latencyMs: 182,
  category: 'SUCCESS',
  errorCode: null,
  errorMessage: null,
  credential: { id: 'key-1', name: 'POS prod', keyPrefix: 'octap_live_ab' },
  userAgent: null,
  createdAt: at,
};
const delivery = (id: string, status: 'DELIVERED' | 'PENDING' | 'DEAD_LETTER') => ({
  id,
  organizationId: 'org-1',
  endpointId: 'ep-1',
  eventId: `ev-${id}`,
  eventType: 'credits.earned',
  payload: {},
  eventSequence: 1,
  occurredAt: at,
  status,
  attemptCount: status === 'DEAD_LETTER' ? 9 : 1,
  nextAttemptAt: at,
  lastResponseStatus: status === 'DELIVERED' ? 200 : 503,
  lastError: null,
  createdAt: at,
  updatedAt: at,
});
const earn: Trace = {
  subject: { type: 'transaction', id: 'tx-1' },
  transaction: {
    id: 'tx-1',
    organizationEndUserId: 'm-1',
    transactionType: 'EARN',
    pointsAmount: 400,
    status: 'CONFIRMED',
    receiptReference: 'A-1029',
    createdAt: at,
  },
  voucherCopy: null,
  ledger: [
    {
      step: 'earn',
      record: { status: 'CONFIRMED', digest: '9QxDigest', confirmedAt: at },
      request,
      requestAbsent: null,
    },
  ],
  deliveries: [delivery('d-1', 'DELIVERED')],
  deliveriesAbsent: null,
};

describe('trace key in the URL', () => {
  it('reads ?trace= trimmed, and ignores an empty or overlong one', () => {
    assert.equal(readTraceKey(new URLSearchParams('trace=%20A-1029%20')), 'A-1029');
    assert.equal(readTraceKey(new URLSearchParams('trace=')), null);
    assert.equal(readTraceKey(new URLSearchParams(`trace=${'x'.repeat(201)}`)), null);
    assert.equal(readTraceKey(new URLSearchParams('status=failed')), null);
  });

  it('opens a trace on top of the page, keeping its own filters, and closing removes only it', () => {
    assert.equal(
      traceSearch('?status=failed&request=req-9', 'tx-1'),
      '?status=failed&request=req-9&trace=tx-1',
    );
    assert.equal(traceSearch('?status=failed&trace=tx-1', null), '?status=failed');
    assert.equal(traceSearch('', 'A 1029'), '?trace=A+1029');
  });
});

describe('a trace, step by step', () => {
  it('follows an earn from its API call to the chain and its webhook, each linked to its object', () => {
    const view = traceView(earn);
    assert.equal(view.recorded.state, 'done');
    assert.deepEqual(view.recorded.links, [
      { type: 'member', id: 'm-1' },
      { type: 'memberTransactions', id: 'm-1' },
    ]);
    assert.equal(view.writes.length, 1);
    const [write] = view.writes;
    assert.equal(write.step, 'earn');
    assert.equal(write.request.state, 'done');
    assert.deepEqual(write.request.links, [
      { type: 'request', id: 'req-1' },
      { type: 'apiKey', id: 'key-1' },
    ]);
    assert.equal(write.chain.state, 'done');
    assert.deepEqual(write.chain.links, [{ type: 'suiTransaction', id: '9QxDigest' }]);
    assert.equal(view.webhooks.state, 'done');
    assert.deepEqual(view.webhooks.links, [{ type: 'delivery', id: 'd-1' }]);
    assert.equal(view.onChain, true);
  });

  it('says why a call or a webhook is missing instead of leaving it blank', () => {
    const view = traceView({
      ...earn,
      ledger: [{ ...earn.ledger[0], request: null, requestAbsent: 'CONSOLE' }],
      deliveries: [],
      deliveriesAbsent: 'NO_ENDPOINT',
    });
    assert.equal(view.writes[0].request.state, 'absent');
    assert.match(view.writes[0].request.absent ?? '', /console/i);
    assert.equal(view.webhooks.state, 'absent');
    assert.match(view.webhooks.absent ?? '', /no webhook endpoint/i);
    for (const reason of ['WORKER', 'EXPIRED', 'NOT_LOGGED'] as const)
      assert.ok(
        traceView({
          ...earn,
          ledger: [{ ...earn.ledger[0], request: null, requestAbsent: reason }],
        }).writes[0].request.absent,
      );
  });

  it('shows a failed call, a write the chain has not confirmed, and a dead webhook as such', () => {
    const view = traceView({
      ...earn,
      ledger: [
        {
          step: 'earn',
          record: { status: 'PENDING', digest: null, confirmedAt: null },
          request: { ...request, statusCode: 503, category: 'SERVER_ERROR' },
          requestAbsent: null,
        },
      ],
      deliveries: [delivery('d-1', 'DELIVERED'), delivery('d-2', 'DEAD_LETTER')],
    });
    assert.equal(view.writes[0].request.state, 'failed');
    assert.equal(view.writes[0].chain.state, 'pending');
    // No digest yet: nothing to open on Sui.
    assert.deepEqual(view.writes[0].chain.links, []);
    assert.equal(view.webhooks.state, 'failed');
    assert.equal(view.onChain, false);
  });

  it('follows each write of a voucher copy with its own call, and only calls it on chain when all are confirmed', () => {
    const copy: Trace = {
      ...earn,
      subject: { type: 'voucherCopy', id: 'vo-1', voucherId: 'v-1' },
      transaction: null,
      voucherCopy: {
        id: 'vo-1',
        voucherId: 'v-1',
        serialCode: 'LATTE-0123456789ABCDEF',
        status: 'REDEEMED',
        claimedAt: at,
        member,
      },
      ledger: [
        {
          step: 'claim',
          record: { status: 'CONFIRMED', digest: 'claimDigest', confirmedAt: at },
          request,
          requestAbsent: null,
        },
        {
          step: 'use',
          record: { status: 'FAILED', digest: 'useDigest', confirmedAt: null },
          request: { ...request, requestId: 'req-2', path: '/v1/vouchers/redeem' },
          requestAbsent: null,
        },
      ],
    };
    const view = traceView(copy);
    assert.deepEqual(view.recorded.links, [
      { type: 'voucherCopies', id: 'v-1' },
      { type: 'member', id: 'm-1' },
    ]);
    assert.deepEqual(
      view.writes.map((write) => [write.step, write.request.links[0], write.chain.state]),
      [
        ['claim', { type: 'request', id: 'req-1' }, 'done'],
        ['use', { type: 'request', id: 'req-2' }, 'failed'],
      ],
    );
    assert.equal(view.onChain, false);
  });

  it('never says something reached the chain when nothing was written', () => {
    const none = traceView({ ...earn, ledger: [] });
    assert.equal(none.writes.length, 0);
    assert.equal(none.onChain, false);
    const notYet = traceView({ ...earn, ledger: [{ ...earn.ledger[0], record: null }] });
    assert.equal(notYet.writes[0].chain.state, 'pending');
    assert.equal(notYet.onChain, false);
  });
});

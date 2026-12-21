import { strict as assert } from 'node:assert';
import {
  momentLabel,
  pageLinks,
  timelineIsPartial,
  verifyText,
  waitingLabel,
} from '../src/app/trace/domain/steps.ts';
import { describe, it } from 'node:test';
import {
  fmtDuration,
  readTraceKey,
  receiptHead,
  receiptSeal,
  recordState,
  stepClock,
  stillVerifying,
  traceableCall,
  traceHit,
  traceKeyOfEvent,
  traceSearch,
  traceSpans,
  traceStart,
  traceView,
  waterfallAxis,
  writeTitle,
  type Trace,
  readTrail,
  trailBack,
  trailOnward,
} from '../src/app/trace/domain/trace.ts';

const at = '2026-12-09T03:00:00.000Z';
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
  it('follows an earn from its API call to its verification and its webhook, each linked to its object', () => {
    const view = traceView(earn);
    assert.equal(view.recorded.state, 'done');
    assert.deepEqual(view.recorded.links, [
      { type: 'member', id: 'm-1' },
      { type: 'memberTransactions', id: 'm-1' },
      { type: 'auditRows', id: 'tx-1', targetType: 'loyalty_transaction' },
    ]);
    assert.equal(view.writes.length, 1);
    const [write] = view.writes;
    assert.equal(write.step, 'earn');
    assert.equal(write.request.state, 'done');
    assert.deepEqual(write.request.links, [
      { type: 'request', id: 'req-1' },
      { type: 'apiKey', id: 'key-1' },
      { type: 'keyTransactions', id: 'key-1' },
    ]);
    assert.equal(write.verify.state, 'done');
    assert.deepEqual(write.verify.links, [{ type: 'suiTransaction', id: '9QxDigest' }]);
    assert.equal(view.webhooks.state, 'done');
    assert.deepEqual(view.webhooks.links, [{ type: 'delivery', id: 'd-1' }]);
    assert.equal(view.verified, true);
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
    for (const reason of ['PORTAL', 'WORKER', 'EXPIRED', 'NOT_LOGGED'] as const)
      assert.ok(
        traceView({
          ...earn,
          ledger: [{ ...earn.ledger[0], request: null, requestAbsent: reason }],
        }).writes[0].request.absent,
      );
  });

  it('names the person and the AI app behind a write with no API call', () => {
    const absent = (write: Partial<Trace['ledger'][number]>) =>
      traceView({ ...earn, ledger: [{ ...earn.ledger[0], request: null, ...write }] }).writes[0]
        .request.absent;
    const minh = { id: 'u-1', label: 'Minh' };
    assert.equal(
      absent({ requestAbsent: 'CONSOLE', actor: minh, via: null }),
      'No API call: done from the console by Minh.',
    );
    // An older Core, or a removed account: the console, with no name.
    assert.equal(
      absent({ requestAbsent: 'CONSOLE' }),
      'No API call: this was done from the console.',
    );
    assert.equal(
      absent({ requestAbsent: 'CONSOLE', actor: { id: 'u-1', label: null } }),
      'No API call: this was done from the console.',
    );
    const via = { clientName: 'Claude Code', tool: 'earn_points', user: minh };
    assert.equal(
      absent({ requestAbsent: 'MCP', actor: null, via }),
      'No API call: done by Minh through Claude Code (MCP).',
    );
    assert.equal(
      absent({ requestAbsent: 'MCP', via: { ...via, user: { id: 'u-1', label: null } } }),
      'No API call: done through Claude Code (MCP).',
    );
    assert.equal(
      absent({ requestAbsent: 'MCP', via: null }),
      'No API call: done through an AI app (MCP).',
    );
    // A reason a newer Core adds is never blank.
    assert.equal(
      absent({ requestAbsent: 'SOMETHING_NEW' as never }),
      'No API call is linked to this step.',
    );
  });

  it('shows a failed call, a write still verifying, and a dead webhook as such', () => {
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
    assert.equal(view.writes[0].verify.state, 'pending');
    // No digest yet: nothing to open in the explorer.
    assert.deepEqual(view.writes[0].verify.links, []);
    assert.equal(view.webhooks.state, 'failed');
    assert.equal(view.verified, false);
  });

  it('follows each write of a voucher copy with its own call, and only calls it verified when all are', () => {
    const copy: Trace = {
      ...earn,
      subject: { type: 'voucherCopy', id: 'vo-1', voucherId: 'v-1' },
      transaction: null,
      voucherCopy: {
        id: 'vo-1',
        voucherId: 'v-1',
        voucherTitle: 'Free latte',
        serialCode: 'LATTE-0123456789ABCDEF',
        status: 'REDEEMED',
        organizationEndUserId: 'm-1',
        claimedAt: at,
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
      { type: 'auditRows', id: 'vo-1', targetType: 'voucher_ownership' },
    ]);
    assert.deepEqual(
      view.writes.map((write) => [write.step, write.request.links[0], write.verify.state]),
      [
        ['claim', { type: 'request', id: 'req-1' }, 'done'],
        ['use', { type: 'request', id: 'req-2' }, 'failed'],
      ],
    );
    assert.equal(view.verified, false);
  });

  it('says who signed each verified write: the customer for a use, a paid claim or a points redeem, OctaP for the rest', () => {
    const signed = (step: string, status: 'CONFIRMED' | 'PENDING' | 'FAILED' = 'CONFIRMED') =>
      traceView({
        ...earn,
        ledger: [{ ...earn.ledger[0], step, record: { status, digest: 'D', confirmedAt: null } }],
      } as Trace).writes[0].signedBy;
    for (const step of ['use', 'claim', 'redeem']) assert.equal(signed(step), 'customer');
    for (const step of ['earn', 'grant', 'reversal', 'refund']) assert.equal(signed(step), 'OctaP');
    // No signed write of its own to name a signer for.
    for (const step of ['expiry', 'adjustment', 'transfer']) assert.equal(signed(step), null);
    // Said only once the chain has it: a use still waiting may not be signed yet.
    assert.equal(signed('use', 'PENDING'), null);
    assert.equal(signed('use', 'FAILED'), null);
  });

  it('while a voucher write is verifying, says webhooks come once it is verified, not that none will', () => {
    const verifying = {
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          step: 'use',
          record: { status: 'PENDING' as const, digest: null, confirmedAt: null },
        },
      ],
      deliveries: [],
    };
    for (const deliveriesAbsent of ['NO_ENDPOINT' as const, null]) {
      const webhooks = traceView({ ...verifying, deliveriesAbsent }).webhooks;
      assert.equal(webhooks.state, 'pending');
      assert.equal(webhooks.absent, 'Webhooks are sent once it is verified.');
    }
    // Nothing pending: the reason stands.
    assert.match(
      traceView({ ...earn, deliveries: [], deliveriesAbsent: 'NO_ENDPOINT' }).webhooks.absent ?? '',
      /no webhook endpoint/i,
    );
    assert.equal(
      traceView({ ...earn, deliveries: [], deliveriesAbsent: null }).webhooks.absent,
      'No webhook was sent for this.',
    );
  });

  it('an earn still verifying has sent credits.earned already: lists it, says another follows, or says why none', () => {
    const verifying = {
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          record: { status: 'PENDING' as const, digest: null, confirmedAt: null },
        },
      ],
    };
    const sent = traceView(verifying).webhooks;
    assert.equal(sent.state, 'done');
    assert.deepEqual(sent.links, [{ type: 'delivery', id: 'd-1' }]);
    assert.equal(sent.note, "Another goes out once it's verified.");
    // None found: no endpoint takes credits.earned, said plainly, never "sent once it is verified".
    const none = traceView({
      ...verifying,
      deliveries: [],
      deliveriesAbsent: 'NO_ENDPOINT',
    }).webhooks;
    assert.equal(none.state, 'absent');
    assert.match(none.absent ?? '', /no webhook endpoint/i);
    // Verified: nothing more to come.
    assert.equal(traceView(earn).webhooks.note, undefined);
  });

  it('a reversal still verifying has sent credits.reversed already, with nothing after it', () => {
    const reversal = {
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          step: 'reversal',
          record: { status: 'PENDING' as const, digest: null, confirmedAt: null },
        },
      ],
    };
    const sent = traceView(reversal).webhooks;
    assert.equal(sent.state, 'done');
    assert.equal(sent.note, undefined);
    const none = traceView({
      ...reversal,
      deliveries: [],
      deliveriesAbsent: 'NO_ENDPOINT',
    }).webhooks;
    assert.equal(none.state, 'absent');
    assert.match(none.absent ?? '', /no webhook endpoint/i);
  });

  it("names each write in a shop owner's words, and a transaction's status as its verification", () => {
    assert.deepEqual(
      ['earn', 'redeem', 'reversal', 'claim', 'grant', 'use', 'refund', 'something_new'].map(
        writeTitle,
      ),
      [
        'Points earned',
        'Points redeemed',
        'Points reversed',
        'Voucher claimed',
        'Voucher given',
        'Voucher used',
        'Points refunded',
        'Something new',
      ],
    );
    const withStatus = (status: string) =>
      recordState({ ...earn, transaction: { ...earn.transaction!, status } } as Trace);
    // Core confirms a transaction when the chain has it: that is Verified, never "Confirmed".
    assert.deepEqual(withStatus('CONFIRMED'), { evidence: 'confirmed' });
    assert.deepEqual(withStatus('PENDING'), { evidence: 'pending' });
    assert.deepEqual(withStatus('FAILED'), { evidence: 'failed' });
    assert.deepEqual(withStatus('REVERSED'), { word: 'Reversed' });
    const copy = (status: string) =>
      recordState({
        ...earn,
        transaction: null,
        voucherCopy: {
          id: 'c-1',
          voucherId: 'v-1',
          voucherTitle: 'Free latte',
          serialCode: 'LATTE-1',
          status,
          organizationEndUserId: 'm-1',
          claimedAt: at,
        },
      } as Trace);
    assert.deepEqual(copy('REDEEMED'), { copy: 'REDEEMED' });
  });

  it('never says verified when there is nothing to verify', () => {
    const none = traceView({ ...earn, ledger: [] });
    assert.equal(none.writes.length, 0);
    assert.equal(none.verified, false);
    const notYet = traceView({ ...earn, ledger: [{ ...earn.ledger[0], record: null }] });
    assert.equal(notYet.writes[0].verify.state, 'absent');
    assert.equal(notYet.verified, false);
  });
});

describe('the trace as a receipt', () => {
  const kept = (write: Partial<Trace['ledger'][number]>) =>
    traceView({ ...earn, ledger: [{ ...earn.ledger[0], ...write }] }).writes[0].kept;
  const day = {
    periodId: 'p-1',
    periodStart: '2026-12-09T00:00:00.000Z',
    periodEnd: '2026-12-10T00:00:00.000Z',
  };

  it('heads with what happened, the signed amount, the member, the order and when', () => {
    assert.deepEqual(receiptHead(earn), {
      title: 'Points earned · order A-1029',
      amount: { figure: '+400', unit: 'points' },
      memberId: 'm-1',
      at,
      failed: false,
    });
    // A failed transaction moved nothing: the receipt strikes its figure through.
    assert.equal(
      receiptHead({ ...earn, transaction: { ...earn.transaction!, status: 'FAILED' } })?.failed,
      true,
    );
    const redeem = {
      ...earn,
      transaction: { ...earn.transaction!, transactionType: 'REDEEM', receiptReference: null },
    };
    assert.deepEqual(receiptHead(redeem)?.amount, { figure: '−400', unit: 'points' });
    assert.equal(receiptHead(redeem)?.title, 'Points redeemed');
    const one = { ...earn, transaction: { ...earn.transaction!, pointsAmount: 1 } };
    assert.deepEqual(receiptHead(one)?.amount, { figure: '+1', unit: 'point' });
  });

  it('seals Verified only once every write is on the chain', () => {
    assert.equal(receiptSeal(earn), 'confirmed');
    const pending = {
      ...earn.ledger[0],
      record: { status: 'PENDING' as const, digest: null, confirmedAt: null },
    };
    assert.equal(receiptSeal({ ...earn, ledger: [earn.ledger[0], pending] }), 'pending');
    const failed = { ...pending, record: { ...pending.record, status: 'FAILED' as const } };
    assert.equal(receiptSeal({ ...earn, ledger: [pending, failed] }), 'failed');
    // Nothing to verify (an expiry): no seal at all, rather than a false one.
    assert.equal(receiptSeal({ ...earn, ledger: [{ ...earn.ledger[0], record: null }] }), null);
  });

  it('times the first step on the clock and every later one as an offset', () => {
    const start = traceStart(earn)!;
    assert.equal(start, new Date(at).getTime());
    assert.match(stepClock(at, start) ?? '', /^\d{2}:\d{2}:\d{2}$/);
    assert.equal(stepClock('2026-12-09T03:00:02.400Z', start), '+2.4 s');
    assert.equal(stepClock(null, start), null);
  });

  it('says where a write is kept for an auditor, or why no sealed record holds it', () => {
    assert.deepEqual(kept({ sealedIn: { ...day, status: 'SEALED' }, sealedAbsent: null }), {
      state: 'done',
      links: [{ type: 'sealedDay', id: day.periodId }],
      note: 'In the sealed record of 9 Dec 2026. No one can change it now.',
    });
    assert.equal(
      kept({ sealedIn: { ...day, status: 'SEALING' }, sealedAbsent: null })?.state,
      'pending',
    );
    assert.deepEqual(kept({ sealedIn: null, sealedAbsent: 'NOT_SEALED_YET' }), {
      state: 'pending',
      links: [],
      note: 'Goes into the sealed record of 9 Dec 2026 once that day ends.',
    });
    assert.match(
      kept({ sealedIn: null, sealedAbsent: 'NOT_CONFIRMED' })?.note ?? '',
      /once it is verified/,
    );
    assert.match(
      kept({
        sealedIn: null,
        sealedAbsent: 'NOT_CONFIRMED',
        record: { status: 'FAILED', digest: null, confirmedAt: null },
      })?.absent ?? '',
      /nothing changed/,
    );
    assert.match(
      kept({ step: 'expiry', sealedIn: null, sealedAbsent: 'NOT_IN_LEDGER' })?.absent ?? '',
      /sealed when they were earned/,
    );
    assert.match(
      kept({ step: 'use', sealedIn: null, sealedAbsent: 'NOT_IN_LEDGER' })?.absent ?? '',
      /before vouchers were/,
    );
    assert.match(
      kept({ sealedIn: null, sealedAbsent: 'NOT_IN_LEDGER' })?.absent ?? '',
      /never needed the chain/,
    );
    // An older Core says nothing: no fifth step rather than a guess.
    assert.equal(kept({}), null);
  });

  it('still names the key of a call past the request log, with a way to its calls', () => {
    const request = traceView({
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          request: null,
          requestAbsent: 'EXPIRED',
          expiredRequest: {
            requestId: 'req-old',
            credential: { id: 'key-1', name: 'POS prod', keyPrefix: 'octap_live_ab' },
            occurredAt: at,
          },
        },
      ],
    }).writes[0].request;
    assert.equal(request.state, 'absent');
    assert.match(request.absent ?? '', /Key “POS prod” \(octap_live_ab…\) asked/);
    assert.deepEqual(request.links, [
      { type: 'apiKey', id: 'key-1' },
      { type: 'keyTransactions', id: 'key-1' },
    ]);
  });
});

describe('an open trace', () => {
  it('reads again by itself only while a write is still verifying', () => {
    assert.equal(stillVerifying(undefined), false);
    assert.equal(stillVerifying({ status: 'NOT_FOUND', key: 'x' }), false);
    assert.equal(
      stillVerifying({ status: 'FOUND', key: 'tx-1', matchedAs: 'transactionId', trace: earn }),
      false,
    );
    const pending = {
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          record: { status: 'PENDING' as const, digest: null, confirmedAt: null },
        },
      ],
    };
    assert.equal(
      stillVerifying({ status: 'FOUND', key: 'tx-1', matchedAs: 'transactionId', trace: pending }),
      true,
    );
  });
});

describe('Trace from the top-bar search', () => {
  it('offers to trace what was typed, over the page that is open', () => {
    assert.deepEqual(
      traceHit(' A-1029 ', {
        pathname: '/organizations/coffee/transactions',
        search: '?status=failed',
      }),
      {
        id: 'trace',
        title: 'Trace “A-1029”',
        subtitle: 'Request ID, transaction ID, serial, record ID or order',
        type: 'Trace',
        to: '/organizations/coffee/transactions?status=failed&trace=A-1029',
      },
    );
  });

  it('stays out of the way for a short or overlong query', () => {
    const where = { pathname: '/organizations/coffee', search: '' };
    assert.equal(traceHit('ab', where), null);
    assert.equal(traceHit('x'.repeat(201), where), null);
  });
});

describe('Trace from a webhook delivery', () => {
  it("follows the fact the event is about: the member's voucher, else its transaction", () => {
    assert.equal(
      traceKeyOfEvent({ data: { transactionId: 'tx-1', organizationEndUserId: 'm-1' } }),
      'tx-1',
    );
    assert.equal(
      traceKeyOfEvent({ data: { voucherOwnershipId: 'vo-1', voucherId: 'v-1' } }),
      'vo-1',
    );
    // A refund names both: the copy is what the trace follows through claim, use and refund.
    assert.equal(
      traceKeyOfEvent({ data: { transactionId: 'tx-2', voucherOwnershipId: 'vo-1' } }),
      'vo-1',
    );
    // An earn that also issued a voucher is the earn's.
    assert.equal(
      traceKeyOfEvent({ data: { transactionId: 'tx-3', voucher: { voucherOwnershipId: 'vo-2' } } }),
      'tx-3',
    );
    // Events about a voucher's terms, a level or the program have nothing to trace.
    assert.equal(traceKeyOfEvent({ data: { voucherId: 'v-1' } }), null);
    assert.equal(traceKeyOfEvent(null), null);
  });
});

describe('Trace from a call in the request log', () => {
  const call = { method: 'POST', statusCode: 201, credential: { keyPrefix: 'octap_live_ab' } };

  it('is offered for a live call that changed something', () => {
    assert.equal(traceableCall(call), true);
    assert.equal(traceableCall({ ...call, method: 'patch' }), true);
  });

  it('is not offered where nothing reached the chain: a read, a refused call, a sandbox key', () => {
    assert.equal(traceableCall({ ...call, method: 'GET' }), false);
    assert.equal(traceableCall({ ...call, statusCode: 409 }), false);
    assert.equal(traceableCall({ ...call, credential: { keyPrefix: 'octap_test_ab' } }), false);
  });
});

describe('the trace as a waterfall', () => {
  const later = (iso: string, ms: number) => new Date(new Date(iso).getTime() + ms).toISOString();
  const confirmed = later(at, 4 * 60_000);
  const timed: Trace = {
    ...earn,
    ledger: [{ ...earn.ledger[0], record: { ...earn.ledger[0].record!, confirmedAt: confirmed } }],
    deliveries: [{ ...delivery('d-1', 'DEAD_LETTER'), createdAt: confirmed }],
  };

  it('draws the call with its latency and the verification until the chain confirmed it', () => {
    const spans = traceSpans(timed);
    assert.deepEqual(
      spans.map((span) => [span.kind, span.end - span.start]),
      [
        ['recorded', 0],
        ['request', 182],
        ['verify', 4 * 60_000 - 182],
        ['delivery', 0],
      ],
    );
  });

  it('draws a verification still waiting up to now', () => {
    const waiting: Trace = {
      ...earn,
      ledger: [
        { ...earn.ledger[0], record: { status: 'PENDING', digest: null, confirmedAt: null } },
      ],
      deliveries: [],
    };
    const now = new Date(at).getTime() + 10_000;
    const verify = traceSpans(waiting, now).find((span) => span.kind === 'verify');
    assert.equal(verify?.open, true);
    assert.equal(verify?.end, now);
  });

  it('breaks a long wait, so the short call stays visible', () => {
    const spans = traceSpans(timed);
    const axis = waterfallAxis(spans);
    assert.equal(axis.breaks.length, 1);
    assert.equal(axis.breaks[0].waitedMs, 4 * 60_000 - 182);
    const call = spans.find((span) => span.kind === 'request')!;
    assert.ok(axis.at(call.end) - axis.at(call.start) > 50);
  });

  it('says a duration in the unit that reads naturally', () => {
    assert.equal(fmtDuration(182), '182 ms');
    assert.equal(fmtDuration(4_200), '4.2 s');
    assert.equal(fmtDuration(4 * 60_000), '4 min');
    assert.equal(fmtDuration(125 * 60_000), '2 h 5 min');
    assert.equal(fmtDuration(3 * 86_400_000), '3 d');
  });
});

describe('the trail back through traces', () => {
  it('reads no trail from a state without one', () => {
    assert.deepEqual(readTrail(undefined), { back: [], origin: null });
    assert.deepEqual(readTrail({ traceTrail: { back: 'x' } }), { back: [], origin: null });
  });

  it('remembers the first page without its trace, and each trace on the way', () => {
    const first = trailOnward(readTrail(null), '/o/acme/transactions?status=failed&trace=tx-1');
    assert.deepEqual(first.traceTrail, {
      back: ['/o/acme/transactions?status=failed&trace=tx-1'],
      origin: '/o/acme/transactions?status=failed',
    });
    const second = trailOnward(first.traceTrail, '/o/acme/transactions?key=k-1&trace=tx-2');
    assert.equal(second.traceTrail.origin, '/o/acme/transactions?status=failed');
    assert.equal(second.traceTrail.back.length, 2);
  });

  it('goes back one trace at a time, and nowhere from the first', () => {
    const trail = { back: ['/a?trace=1', '/b?trace=2'], origin: '/a' };
    assert.deepEqual(trailBack(trail), {
      to: '/b?trace=2',
      state: { traceTrail: { back: ['/a?trace=1'], origin: '/a' } },
    });
    assert.equal(trailBack({ back: [], origin: '/a' }), null);
  });
});

describe('exits from a trace', () => {
  it("leads an MCP-made write to the person's tool calls, and keeps Owner pages from a Business Developer", () => {
    const mcp = {
      ...earn,
      ledger: [
        {
          ...earn.ledger[0],
          request: null,
          requestAbsent: 'MCP' as const,
          via: { clientName: 'Claude Code', tool: 'earn_points', user: { id: 'u-1', label: 'An' } },
        },
      ],
    };
    const [write] = traceView(mcp).writes;
    assert.deepEqual(write.request.links, [{ type: 'mcpActivity', id: 'u-1' }]);
    assert.deepEqual(pageLinks(write.request, false), []);
    assert.deepEqual(
      // The audit history is a Business Developer's too (role gaps).
      pageLinks(traceView(earn).recorded, false).map((link) => link.type),
      ['member', 'memberTransactions', 'auditRows'],
    );
  });
});

describe('a voucher given from the console', () => {
  const given = (actor: { id: string; label: string | null } | null) =>
    traceView({
      ...earn,
      subject: { type: 'voucherCopy', id: 'c-1', voucherId: 'v-1' },
      transaction: null,
      voucherCopy: {
        id: 'c-1',
        voucherId: 'v-1',
        voucherTitle: 'Free latte',
        serialCode: 'LATTE-1',
        status: 'ACTIVE',
        organizationEndUserId: 'm-1',
        claimedAt: '2026-12-03T23:30:00.000Z',
      },
      ledger: [
        { ...earn.ledger[0], step: 'grant', request: null, requestAbsent: 'CONSOLE', actor },
      ],
    } as Trace);

  it("reaches the give row, which Core files under the voucher: that person's gives of it that day", () => {
    assert.deepEqual(given({ id: 'u-1', label: 'An' }).recorded.links.at(-1), {
      type: 'voucherGives',
      id: 'v-1',
      actorId: 'u-1',
      day: '2026-12-03',
    });
  });

  it('without an actor from an older Core, every give of the voucher that day', () => {
    assert.deepEqual(given(null).recorded.links.at(-1), {
      type: 'voucherGives',
      id: 'v-1',
      actorId: null,
      day: '2026-12-03',
    });
  });

  it('a claimed copy has no give to reach', () => {
    const claimed = traceView({
      ...earn,
      transaction: null,
      voucherCopy: {
        id: 'c-1',
        voucherId: 'v-1',
        voucherTitle: 'Free latte',
        serialCode: 'LATTE-1',
        status: 'ACTIVE',
        organizationEndUserId: 'm-1',
        claimedAt: '2026-12-03T10:00:00.000Z',
      },
      ledger: [{ ...earn.ledger[0], step: 'claim' }],
    } as Trace);
    assert.equal(
      claimed.recorded.links.some((link) => link.type === 'voucherGives'),
      false,
    );
  });
});

describe('verifyText', () => {
  const pending = (waiting: unknown) => ({
    step: 'redeem',
    record: {
      status: 'PENDING' as const,
      digest: null,
      confirmedAt: null,
      waiting: waiting as never,
    },
  });

  it('says why a write is pending, so the trace alone explains it', () => {
    const at = Date.parse('2026-12-20T11:40:00Z');
    const text = verifyText(
      'pending',
      pending({
        reason: 'CUSTOMER',
        since: '2026-12-20T11:36:57.000Z',
        confirmBy: '2026-12-20T11:46:57.000Z',
        releasableFrom: '2026-12-20T12:06:57.000Z',
      }),
      at,
    );
    assert.match(text!, /hasn't approved it in OctaP's box yet/);
    // An older Core: the general words.
    assert.equal(
      verifyText('pending', pending(undefined)),
      'Not verified yet. This updates by itself.',
    );
    // The step's badge names the wait instead of "Verifying…", and is left alone when Core doesn't say.
    assert.equal(
      waitingLabel(pending({ reason: 'QUEUED', since: '2026-12-20T11:36:57.000Z' })),
      'Waiting to be sent',
    );
    assert.equal(waitingLabel(pending(undefined)), null);
  });

  it('says why a write failed when Core kept the reason', () => {
    const failed = {
      step: 'redeem',
      record: { status: 'FAILED' as const, digest: null, confirmedAt: null },
    };
    assert.match(
      verifyText('failed', { ...failed, failureCode: 'NOT_SIGNED' })!,
      /didn't approve it in time/,
    );
    assert.match(verifyText('failed', { ...failed, failureCode: null })!, /not recorded/i);
  });
});

describe("a write's timeline (Core #298)", () => {
  it('names each moment, a voucher use holding a voucher and anything else points', () => {
    assert.equal(momentLabel('HELD', 'redeem'), 'Points held for it');
    assert.equal(momentLabel('HELD', 'use'), 'Voucher held for it');
    assert.equal(momentLabel('ASKED', 'redeem'), 'Shown to the customer');
    assert.equal(momentLabel('SIGNED', 'redeem'), 'Customer approved');
    assert.equal(momentLabel('CONFIRMED', 'earn'), 'Verified');
    assert.equal(momentLabel('RELEASED', 'redeem'), 'Not approved in time, given back');
    assert.equal(momentLabel('CANCELLED', 'redeem'), 'Cancelled, given back');
    assert.equal(
      momentLabel('CANCELLED', 'redeem', 'CUSTOMER'),
      'Cancelled by the customer, given back',
    );
    assert.equal(
      momentLabel('CANCELLED', 'use', 'BUSINESS'),
      'Cancelled by the business, given back',
    );
    assert.equal(momentLabel('CANCELLED', 'earn', 'BUSINESS'), 'Cancelled');
    // A kind a newer Core adds is left out, not shown raw.
    assert.equal(momentLabel('LATER', 'redeem'), null);
  });

  it('says a verified write with no approve or send time was kept before every step was', () => {
    const at = '2026-12-21T10:00:00.000Z';
    assert.equal(
      timelineIsPartial([
        { kind: 'ACCEPTED', at },
        { kind: 'CONFIRMED', at },
      ]),
      true,
    );
    assert.equal(
      timelineIsPartial([
        { kind: 'ACCEPTED', at },
        { kind: 'SENT', at },
        { kind: 'CONFIRMED', at },
      ]),
      false,
    );
    // Still waiting: nothing is missing yet.
    assert.equal(
      timelineIsPartial([
        { kind: 'HELD', at },
        { kind: 'ASKED', at },
      ]),
      false,
    );
  });
});

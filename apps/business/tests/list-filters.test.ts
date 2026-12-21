import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  hasTransactionFilters,
  NO_TRANSACTION_FILTERS,
  rangeBounds,
  readTransactionFilters,
  rowOpens,
  transactionParams,
  transactionQuery,
} from '../src/app/transactions/domain/transactions.ts';
import {
  NO_REQUEST_FILTERS,
  readRequestLogFilters,
  requestLogParams,
  requestLogSearchValues,
} from '../../../packages/shared/src/request-log/model.ts';

const member = '3f2a1b9c-0d4e-4f5a-8b6c-7d8e9f0a1b2c';

describe('transaction filters in the URL', () => {
  it('reads a link from a member panel and a notification', () => {
    assert.deepEqual(readTransactionFilters({ member, status: 'failed', type: 'earn' }), {
      memberId: member,
      status: 'FAILED',
      type: 'EARN',
      range: { preset: 'all' },
      campaignId: '',
      credentialId: '',
      receiptReference: '',
      sandbox: false,
    });
  });

  it('reads one order number from ?order=, trimmed, and round-trips it', () => {
    const filters = readTransactionFilters({ order: '  ORDER-1042 ' });
    assert.equal(filters.receiptReference, 'ORDER-1042');
    assert.equal(transactionParams(filters).order, 'ORDER-1042');
    assert.deepEqual(readTransactionFilters(transactionParams(filters)), filters);
    assert.equal(hasTransactionFilters(filters), true);
    // Longer than Core takes: ignored rather than sent.
    assert.equal(readTransactionFilters({ order: 'x'.repeat(201) }).receiptReference, '');
  });

  it('ignores values the page does not offer, rather than sending them to Core', () => {
    assert.deepEqual(
      readTransactionFilters({ member: 'not-an-id', status: 'lost', type: 'gift', range: '1y' }),
      NO_TRANSACTION_FILTERS,
    );
  });

  it('reads one UTC day, which wins over a preset', () => {
    const filters = readTransactionFilters({ day: '2026-12-08', range: '7d' });
    assert.deepEqual(filters.range, { day: Date.UTC(2026, 11, 8) });
  });

  it('writes lower case and leaves out what does not narrow', () => {
    assert.deepEqual(
      transactionParams({ ...NO_TRANSACTION_FILTERS, status: 'FAILED', range: { preset: '30d' } }),
      {
        member: '',
        campaign: '',
        key: '',
        order: '',
        type: '',
        status: 'failed',
        range: '30d',
        day: '',
        from: '',
        to: '',
        env: '',
      },
    );
    assert.equal(transactionParams({ ...NO_TRANSACTION_FILTERS }).range, '');
  });

  it('round-trips every filter', () => {
    const filters = readTransactionFilters({ member, type: 'redeem', day: '2026-12-01' });
    assert.deepEqual(readTransactionFilters(transactionParams(filters)), filters);
  });

  it('reads a span of days, both included, as Insights links to it', () => {
    const filters = readTransactionFilters({ from: '2026-11-01', to: '2026-11-30', range: '7d' });
    assert.deepEqual(filters.range, { from: Date.UTC(2026, 10, 1), to: Date.UTC(2026, 10, 30) });
    assert.deepEqual(rangeBounds(filters.range), {
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-12-01T00:00:00.000Z',
    });
    assert.deepEqual(readTransactionFilters(transactionParams(filters)), filters);
  });

  it('ignores a span that ends before it starts, or misses an end', () => {
    assert.deepEqual(
      readTransactionFilters({ from: '2026-11-30', to: '2026-11-01' }).range,
      NO_TRANSACTION_FILTERS.range,
    );
    assert.deepEqual(
      readTransactionFilters({ from: '2026-11-01' }).range,
      NO_TRANSACTION_FILTERS.range,
    );
  });

  it('lets a day picked on the heatmap win over a span', () => {
    const filters = readTransactionFilters({
      day: '2026-11-05',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    assert.deepEqual(filters.range, { day: Date.UTC(2026, 10, 5) });
  });

  it('opens the sandbox history with ?env=sandbox, and keeps live as the default', () => {
    assert.equal(readTransactionFilters({ env: 'sandbox', member }).sandbox, true);
    assert.equal(readTransactionFilters({ env: 'live' }).sandbox, false);
    assert.equal(readTransactionFilters({ env: 'SANDBOX' }).sandbox, true);
    assert.equal(transactionParams({ ...NO_TRANSACTION_FILTERS, sandbox: true }).env, 'sandbox');
    assert.equal(transactionParams(NO_TRANSACTION_FILTERS).env, '');
  });

  it('knows when the list is narrowed', () => {
    assert.equal(hasTransactionFilters(NO_TRANSACTION_FILTERS), false);
    assert.equal(hasTransactionFilters({ ...NO_TRANSACTION_FILTERS, memberId: member }), true);
  });
});

describe('what a transaction row opens', () => {
  it('opens the trace; a sandbox row, which never reaches the ledger, opens its member', () => {
    assert.equal(rowOpens({ isSandbox: false }), 'trace');
    assert.equal(rowOpens({ isSandbox: true }), 'member');
  });
});

describe("one campaign's transactions (W-7)", () => {
  const campaign = 'c9c90000-0000-4000-8000-000000000009';

  it('reads ?campaign= as a campaign ID, and drops anything else', () => {
    assert.equal(readTransactionFilters({ campaign }).campaignId, campaign);
    assert.equal(readTransactionFilters({ campaign: 'tet-2027' }).campaignId, '');
    assert.equal(
      transactionParams({ ...NO_TRANSACTION_FILTERS, campaignId: campaign }).campaign,
      campaign,
    );
    assert.equal(hasTransactionFilters({ ...NO_TRANSACTION_FILTERS, campaignId: campaign }), true);
  });

  it('asks Core for the earns the campaign boosted, in the live history', () => {
    const query = transactionQuery({
      ...NO_TRANSACTION_FILTERS,
      campaignId: campaign,
      type: 'EARN',
    });
    assert.equal(query.campaignId, campaign);
    assert.equal(query.type, 'EARN');
  });

  it('never sends a campaign to the sandbox, which keeps none and refuses the field', () => {
    const query = transactionQuery({
      ...NO_TRANSACTION_FILTERS,
      campaignId: campaign,
      sandbox: true,
    });
    assert.equal('campaignId' in query, false);
  });

  it('leaves out what does not narrow', () => {
    assert.deepEqual(Object.keys(transactionQuery(NO_TRANSACTION_FILTERS)), []);
  });
});

describe('request log filters in the URL', () => {
  it("reads an API key's calls in one environment", () => {
    const filters = readRequestLogFilters({ credentialId: 'key-1', environment: 'sandbox' });
    assert.equal(filters.credentialId, 'key-1');
    assert.equal(filters.environment, 'SANDBOX');
    assert.deepEqual(requestLogParams(filters), { credentialId: 'key-1', environment: 'SANDBOX' });
  });

  it('drops values Core would refuse', () => {
    assert.deepEqual(
      readRequestLogFilters({
        environment: 'staging',
        method: 'trace',
        status: '418',
        category: 'toString',
      }),
      NO_REQUEST_FILTERS,
    );
  });

  it('round-trips, with the environment in lower case', () => {
    const filters = { ...NO_REQUEST_FILTERS, method: 'POST', environment: 'LIVE' as const };
    const values = requestLogSearchValues(filters);
    assert.equal(values.environment, 'live');
    assert.deepEqual(readRequestLogFilters(values), filters);
  });
});

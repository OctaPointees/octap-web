import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  actionFiltersFor,
  backupCopyLabel,
  CHANGED_PART,
  dayHistoryFilters,
  dayStatus,
  driveOutcomeOf,
  mcpCallsSearch,
  readsHistoryOf,
  foldMcpCalls,
  historyParams,
  MCP_TOOL_CALL_ACTION,
  sealedFacts,
  traceKeyOfAudit,
  holds,
  NO_HISTORY_FILTERS,
  periodLabel,
} from '../src/app/audit/domain/audit.ts';
import {
  actionLabel,
  actionParam,
  ACTION_FILTERS,
} from '../../../packages/shared/src/audit-log/model.ts';
import { apiCallSearch } from '../../../packages/shared/src/request-log/link.ts';

const day = { periodStart: '2026-12-03T00:00:00.000Z', periodEnd: '2026-12-04T00:00:00.000Z' };

describe('sealed days', () => {
  it('names a whole day by its UTC date', () => {
    assert.equal(periodLabel(day), '3 Dec 2026');
  });

  it('gives a shorter period its times, so two never look alike', () => {
    assert.equal(
      periodLabel({
        periodStart: '2026-12-03T10:00:00.000Z',
        periodEnd: '2026-12-03T10:05:00.000Z',
      }),
      '3 Dec 2026, 10:00–10:05 UTC',
    );
  });

  it('holds an instant from its start up to, not including, its end', () => {
    assert.equal(holds(day, '2026-12-03T00:00:00.000Z'), true);
    assert.equal(holds(day, '2026-12-03T23:59:59.999Z'), true);
    assert.equal(holds(day, '2026-12-04T00:00:00.000Z'), false);
  });

  it('says waiting, no activity, or sealed', () => {
    assert.equal(
      dayStatus({ status: 'SEALING', ledgerCount: 4, auditCount: 1 }).label,
      'Waiting to be sealed',
    );
    assert.equal(
      dayStatus({ status: 'SEALED', ledgerCount: 0, auditCount: 0 }).label,
      'No activity',
    );
    assert.equal(dayStatus({ status: 'SEALED', ledgerCount: 0, auditCount: 2 }).label, 'Sealed');
    // A day with only voucher writes is sealed, not empty; the first format has no count.
    assert.equal(
      dayStatus({ status: 'SEALED', ledgerCount: 0, auditCount: 0, voucherCount: 3 }).label,
      'Sealed',
    );
    assert.equal(
      dayStatus({ status: 'SEALED', ledgerCount: 0, auditCount: 0, voucherCount: null }).label,
      'No activity',
    );
  });

  it("names a changed voucher section when a day sealed in the second format doesn't match", () => {
    assert.equal(CHANGED_PART.vouchers, "The day's voucher records changed after sealing.");
  });
});

describe('backup copy', () => {
  it('says whether the copy is kept, and which later seal locks it in', () => {
    assert.equal(
      backupCopyLabel({ status: 'ARCHIVED', anchoredIn: { periodId: 'p' } }, '4 Dec 2026'),
      'Kept · locked in by the seal of 4 Dec 2026',
    );
    assert.equal(
      backupCopyLabel({ status: 'ARCHIVED', anchoredIn: null }, null),
      'Kept · locked in by the next seal',
    );
    assert.equal(backupCopyLabel({ status: 'PENDING', anchoredIn: null }, null), 'Being kept');
    assert.equal(
      backupCopyLabel({ status: 'SKIPPED', anchoredIn: null }, null),
      'None: nothing to keep this day',
    );
    assert.equal(
      backupCopyLabel({ status: 'DISABLED', anchoredIn: null }, null),
      'Not kept by this deployment',
    );
    assert.equal(
      backupCopyLabel({ status: 'MISMATCH', anchoredIn: null }, null),
      "Not kept: the day's records changed after sealing",
    );
  });

  it('names a changed list of backup copies', () => {
    assert.equal(
      CHANGED_PART.archives,
      'The list of backup copies this day locks in changed after sealing.',
    );
  });
});

describe('action history filters', () => {
  it('sends only the filters set, with dates as whole UTC days', () => {
    assert.deepEqual(historyParams(NO_HISTORY_FILTERS), {});
    assert.deepEqual(
      historyParams({
        ...NO_HISTORY_FILTERS,
        from: '2026-12-01',
        to: '2026-12-03',
        targetType: 'member',
        targetId: 'm1',
      }),
      {
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-04T00:00:00.000Z',
        targetType: 'member',
        targetId: 'm1',
      },
    );
  });

  it('offers only filters Core reads as a prefix: each ends in a dot', () => {
    for (const { value } of ACTION_FILTERS) if (value) assert.ok(value.endsWith('.'), value);
  });

  it('turns a bare word into a prefix and keeps an exact action', () => {
    assert.equal(actionParam(' voucher '), 'voucher.');
    assert.equal(actionParam('voucher.activated'), 'voucher.activated');
    assert.equal(actionParam(''), undefined);
  });
});

describe('audit entry → its API call', () => {
  const entry = (type: string, requestId: string | null) => ({ actor: { type }, requestId });

  it('links an entry an API key made to its call in the request log', () => {
    assert.equal(apiCallSearch(entry('CREDENTIAL', 'req-1')), '?request=req-1');
  });

  it('links nothing a person or OctaP did: the request log keeps only API key calls', () => {
    assert.equal(apiCallSearch(entry('USER', 'req-1')), null);
    assert.equal(apiCallSearch(entry('SYSTEM', 'req-1')), null);
    assert.equal(apiCallSearch(entry('CREDENTIAL', null)), null);
  });
});

describe('Trace and MCP in the action history', () => {
  const row = (overrides: Partial<Parameters<typeof foldMcpCalls>[0][number]> = {}) => ({
    action: 'credits.earned',
    target: { type: 'loyalty_transaction', id: 'tx-1' },
    requestId: 'req-1',
    changes: null,
    ...overrides,
  });

  it("follows a row's transaction or member's voucher, and nothing else", () => {
    assert.equal(traceKeyOfAudit(row()), 'tx-1');
    assert.equal(traceKeyOfAudit(row({ target: { type: 'voucher_ownership', id: 'c-1' } })), 'c-1');
    assert.equal(
      traceKeyOfAudit(
        row({
          action: 'voucher.given',
          target: { type: 'voucher', id: 'v-1' },
          changes: { voucherOwnershipId: 'c-2' },
        }),
      ),
      'c-2',
    );
    assert.equal(traceKeyOfAudit(row({ target: { type: 'api_key', id: 'k-1' } })), null);
  });

  it('turns an MCP tool call into a badge on the changes it made, and keeps a marker with none on the page', () => {
    const marker = row({
      action: MCP_TOOL_CALL_ACTION,
      target: { type: 'mcp_tool_call', id: 'call-1' },
      changes: { tool: 'earn_points', client: 'Claude Code' },
    });
    const folded = foldMcpCalls([
      row(),
      marker,
      row({ requestId: 'req-2', target: { type: 'loyalty_transaction', id: 'tx-2' } }),
    ]);
    assert.equal(folded.length, 2);
    assert.deepEqual(folded[0].via, { client: 'Claude Code', tool: 'earn_points' });
    assert.equal(folded[1].via, undefined);
    // Its change is on another page: the marker stays, rather than vanish.
    assert.deepEqual(
      foldMcpCalls([marker]).map((r) => r.action),
      [MCP_TOOL_CALL_ACTION],
    );
  });
});

describe("a Business Developer's action history", () => {
  it('reads only the integration: API keys, webhooks and the sandbox', () => {
    for (const type of ['api_key', 'webhook_endpoint', 'webhook_delivery', 'sandbox'])
      assert.equal(readsHistoryOf(false, type), true, type);
    for (const type of ['member', 'voucher', 'loyalty_transaction', 'organization'])
      assert.equal(readsHistoryOf(false, type), false, type);
    assert.equal(readsHistoryOf(true, 'member'), true);
  });

  it('offers only the integration actions to filter by', () => {
    assert.deepEqual(
      actionFiltersFor(false).map((option) => option.value),
      ['', 'api_key.', 'webhook_endpoint.', 'webhook_delivery.'],
    );
    assert.deepEqual(
      actionFiltersFor(true).map((option) => option.value),
      ACTION_FILTERS.map((option) => option.value),
    );
  });

  it("asks Core for nothing it would refuse: a link to an Owner's item reads as no item", () => {
    const filters = { ...NO_HISTORY_FILTERS, targetType: 'member', targetId: 'm-1' };
    assert.deepEqual(historyParams(filters, false), {});
    assert.deepEqual(historyParams(filters, true), { targetType: 'member', targetId: 'm-1' });
    assert.deepEqual(historyParams({ ...filters, targetType: 'api_key', targetId: 'k-1' }, false), {
      targetType: 'api_key',
      targetId: 'k-1',
    });
  });
});

describe('the links between the action history, MCP Activity and the sealed days', () => {
  it("opens a change an AI app made among that person's tool calls of that day", () => {
    assert.equal(
      mcpCallsSearch({
        actor: { type: 'USER', id: 'u-1' },
        occurredAt: '2026-12-12T23:30:00.000Z',
        via: { client: 'Claude Code', tool: 'pause_voucher' },
      }),
      '?tab=activity&userId=u-1&tool=pause_voucher&from=2026-12-12&to=2026-12-12',
    );
    assert.equal(
      mcpCallsSearch({
        actor: { type: 'USER', id: 'u-1' },
        occurredAt: '2026-12-12T23:30:00.000Z',
        via: { client: 'Claude Code', tool: '' },
      }),
      '?tab=activity&userId=u-1&from=2026-12-12&to=2026-12-12',
    );
  });

  it("opens a sealed day's actions: the UTC days it covers", () => {
    assert.deepEqual(dayHistoryFilters(day), {
      ...NO_HISTORY_FILTERS,
      from: '2026-12-03',
      to: '2026-12-03',
    });
    // A demo period of a few minutes stays on its own day.
    assert.deepEqual(
      dayHistoryFilters({
        periodStart: '2026-12-03T10:00:00.000Z',
        periodEnd: '2026-12-03T10:05:00.000Z',
      }),
      { ...NO_HISTORY_FILTERS, from: '2026-12-03', to: '2026-12-03' },
    );
  });
});

describe("a sealed day's facts", () => {
  it('lists transactions and voucher writes by confirmation, a paid claim once by its copy', () => {
    const facts = sealedFacts({
      ledger: [
        {
          id: 'tx-2',
          type: 'REDEEM',
          pointsAmount: 50,
          memberId: 'm-1',
          confirmedAt: '2026-12-03T09:00:00Z',
        },
        {
          id: 'tx-1',
          type: 'EARN',
          pointsAmount: 120,
          memberId: 'm-1',
          confirmedAt: '2026-12-03T08:00:00Z',
        },
      ],
      vouchers: [
        {
          kind: 'CLAIM',
          voucherCopyId: 'c-1',
          memberId: 'm-1',
          transactionId: 'tx-2',
          confirmedAt: '2026-12-03T09:00:01Z',
        },
      ],
    });
    // The paid claim keeps the points it cost.
    assert.equal(facts.find((fact) => fact.traceKey === 'c-1')?.points, 50);
    assert.deepEqual(
      facts.map((fact) => [fact.traceKey, fact.kind]),
      [
        ['tx-1', 'transaction'],
        ['c-1', 'voucher'],
      ],
    );
  });

  it('reads a day sealed in the first format, which kept no vouchers', () => {
    assert.equal(
      sealedFacts({
        ledger: [{ id: 'tx-1', type: 'EARN', pointsAmount: 1, memberId: 'm', confirmedAt: 'x' }],
      }).length,
      1,
    );
  });
});

describe("the Owner's Google Drive copy", () => {
  it('marks a day the daily check found changed, whatever its counts', () => {
    const status = dayStatus({
      status: 'SEALED',
      ledgerCount: 0,
      auditCount: 0,
      checkResult: 'MISMATCH',
    });
    assert.equal(status.tone, 'badge-error');
    assert.equal(status.label, 'Changed after sealing');
    assert.equal(
      dayStatus({ status: 'SEALED', ledgerCount: 1, auditCount: 0, checkResult: 'MATCH' }).label,
      'Sealed',
    );
  });

  it('reads only the outcomes Core sends back from Google', () => {
    assert.equal(driveOutcomeOf('connected'), 'connected');
    assert.equal(driveOutcomeOf('no-permission'), 'no-permission');
    assert.equal(driveOutcomeOf('something-else'), null);
    assert.equal(driveOutcomeOf(null), null);
  });

  it('names the copy in the action history', () => {
    assert.equal(actionLabel('evidence_drive.connected'), 'Google Drive copy connected');
    assert.equal(actionLabel('evidence_drive.stopped'), 'Google Drive copy stopped');
  });
});

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  dayStatus,
  historyParams,
  holds,
  NO_HISTORY_FILTERS,
  periodLabel,
} from '../src/app/audit/domain/audit.ts';
import { actionParam, ACTION_FILTERS } from '../../../packages/shared/src/audit-log/model.ts';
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

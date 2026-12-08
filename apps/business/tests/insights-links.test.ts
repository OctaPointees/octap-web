import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { customPeriod, periodLink, presetPeriod } from '../src/app/insights/domain/insights.ts';

describe('Insights figures link to the transactions they count', () => {
  const now = Date.UTC(2026, 11, 9, 10);

  it('keeps a preset the Transactions page also offers', () => {
    assert.deepEqual(periodLink('7d', presetPeriod('7d', now)), { range: '7d' });
    assert.deepEqual(periodLink('90d', presetPeriod('90d', now)), { range: '90d' });
  });

  it('turns a year, or two picked dates, into a span of days', () => {
    assert.deepEqual(periodLink('365d', presetPeriod('365d', now)), {
      from: '2025-12-09',
      to: '2026-12-09',
    });
    const { period } = customPeriod('2026-11-01', '2026-11-30');
    assert.ok(period);
    assert.deepEqual(periodLink('custom', period), { from: '2026-11-01', to: '2026-11-30' });
  });
});

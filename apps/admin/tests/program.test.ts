import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  expiryCount,
  salesBps,
  salesForPoints,
} from '../src/app/features/dashboard/pages/requests/program.ts';

describe('a budget or cap in sales', () => {
  it('counts the % back on whole point-values', () => {
    // 5% back, a point worth 1.000 ₫: 1 point per 20.000 ₫ spent.
    const bps = salesBps({ earnBps: 500, pointValueVnd: 1_000 });
    assert.equal(salesForPoints(1, bps), 20_000);
    assert.equal(salesForPoints(100_000, bps), 2_000_000_000);
  });

  it('reads a point worth 1 ₫ as the plain rate', () => {
    assert.equal(salesBps({ earnBps: 500, pointValueVnd: 1 }), 500);
    assert.equal(salesForPoints(1_000, 500), 20_000);
  });

  it('gives no figure without a point value or a rate', () => {
    assert.equal(salesBps({ earnBps: 500, pointValueVnd: 0 }), null);
    assert.equal(salesForPoints(1_000, 0), null);
  });
});

describe('how long points last', () => {
  it('reads a program set up in months as months, not as never', () => {
    // Core sends { expiryMonths: 12, expiryDays: null } for a 12-month program.
    assert.equal(expiryCount({ expiryMonths: 12, expiryDays: null }), '12 months');
  });

  it('reads an older day-based program in days', () => {
    assert.equal(expiryCount({ expiryMonths: null, expiryDays: 365 }), '365 days');
  });

  it('gives null when points never expire', () => {
    assert.equal(expiryCount({ expiryMonths: null, expiryDays: null }), null);
  });
});

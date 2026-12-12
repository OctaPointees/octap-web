import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { salesBps, salesForPoints } from '../src/app/features/dashboard/pages/requests/program.ts';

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

  it('treats a missing point value as 1 ₫, and a zero rate as no figure', () => {
    assert.equal(salesBps({ earnBps: 500, pointValueVnd: 0 }), 500);
    assert.equal(salesForPoints(1_000, 0), null);
  });
});

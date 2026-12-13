import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { changeLines } from '@octap/shared/audit-log';
import { numberFormat } from '@octap/shared/i18n';

describe('numbers', () => {
  it('group whole numbers with dots', () => {
    assert.equal(numberFormat().format(1_712_400), '1.712.400');
  });

  it("keep the language's groups when a decimal point is there, so it reads one way", () => {
    assert.equal(numberFormat({ maximumFractionDigits: 1 }).format(1234.5), '1,234.5');
    assert.equal(numberFormat({ maximumFractionDigits: 1 }).format(3.4), '3.4');
  });
});

describe('audit changes', () => {
  it("read Core's codes as words, but keep other values as written", () => {
    assert.deepEqual(changeLines({ status: { from: 'DRAFT', to: 'ACTIVE' } }), [
      ['Status', 'Draft → Active'],
    ]);
    assert.deepEqual(changeLines({ code: 'WELCOME10', currency: 'VND' }), [
      ['Code', 'WELCOME10'],
      ['Currency', 'VND'],
    ]);
    assert.deepEqual(changeLines({ budgetCap: 2_000_000 }), [['Budget cap', '2.000.000']]);
  });
});

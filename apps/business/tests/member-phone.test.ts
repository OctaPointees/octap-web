import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { maskPhone } from '../../../packages/shared/src/utils/phone.ts';

describe("a member's phone number on screen (OCT-280)", () => {
  it('shows only the last 4 digits', () => {
    assert.equal(maskPhone('+84912345678'), '•••• 5678');
    assert.equal(maskPhone('0912 345 678'), '•••• 5678');
  });

  it('shows nothing when there is no number', () => {
    assert.equal(maskPhone(null), null);
    assert.equal(maskPhone(undefined), null);
    assert.equal(maskPhone(''), null);
  });
});

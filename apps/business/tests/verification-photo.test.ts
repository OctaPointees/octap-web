import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { PHOTO_MAX_SIDE, scaledSize } from '../src/app/organization/data/photoSize.ts';

describe('scaledSize', () => {
  it('shrinks a 50 MP phone photo to the longest side eKYC needs', () => {
    assert.deepEqual(scaledSize(8160, 6120), { width: PHOTO_MAX_SIDE, height: 1500 });
    assert.deepEqual(scaledSize(6120, 8160), { width: 1500, height: PHOTO_MAX_SIDE });
  });

  it('never enlarges a photo already small enough', () => {
    assert.deepEqual(scaledSize(1600, 1000), { width: 1600, height: 1000 });
  });
});

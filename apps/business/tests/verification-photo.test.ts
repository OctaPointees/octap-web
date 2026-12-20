import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  PHOTO_MAX_SIDE,
  photoNeedsRedraw,
  scaledSize,
} from '../src/app/organization/data/photoSize.ts';

describe('scaledSize', () => {
  it('shrinks a 50 MP phone photo to the longest side eKYC needs', () => {
    assert.deepEqual(scaledSize(8160, 6120), { width: PHOTO_MAX_SIDE, height: 1500 });
    assert.deepEqual(scaledSize(6120, 8160), { width: 1500, height: PHOTO_MAX_SIDE });
  });

  it('never enlarges a photo already small enough', () => {
    assert.deepEqual(scaledSize(1600, 1000), { width: 1600, height: 1000 });
  });
});

describe('photoNeedsRedraw', () => {
  const photo = { width: 4000, height: 3000, bytes: 4 * 1024 * 1024, type: 'image/jpeg' };

  it('sends a phone photo eKYC takes as it is, so every browser sends the same picture', () => {
    assert.equal(photoNeedsRedraw(photo), false);
    assert.equal(photoNeedsRedraw({ ...photo, type: 'image/png' }), false);
  });

  it('redraws only what eKYC would refuse: over 8 MB, over 40 MP, or another type', () => {
    assert.equal(photoNeedsRedraw({ ...photo, bytes: 9 * 1024 * 1024 }), true);
    assert.equal(photoNeedsRedraw({ ...photo, width: 8160, height: 6120 }), true);
    assert.equal(photoNeedsRedraw({ ...photo, type: 'image/heic' }), true);
  });
});

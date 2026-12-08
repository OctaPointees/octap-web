import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  changedCopies,
  chainMarks,
  copyStatusLabel,
  issuedViaLabel,
  performanceOf,
  totalCopies,
  voucherTabOf,
} from '../src/app/rewards/domain/copies.ts';

const counts = {
  reserved: 1,
  available: 3,
  redeemed: 4,
  expired: 1,
  cancelled: 2,
  paid: 5,
  expiringSoon: 2,
};

describe('copyStatusLabel', () => {
  it('names a waiting copy by what it waits for', () => {
    assert.equal(copyStatusLabel('RESERVED', 'PAID_CLAIM'), 'Pending signature');
    assert.equal(copyStatusLabel('RESERVED', 'GRANT'), 'Issuing');
    assert.equal(copyStatusLabel('RESERVED', null), 'Issuing');
  });
  it('uses business words for the rest', () => {
    assert.deepEqual(
      (['AVAILABLE', 'REDEEMED', 'EXPIRED', 'CANCELLED'] as const).map((s) =>
        copyStatusLabel(s, 'GRANT'),
      ),
      ['Ready', 'Used', 'Expired', 'Cancelled'],
    );
  });
});

describe('issuedViaLabel', () => {
  it('says how the member got it, and admits when it is not known', () => {
    assert.deepEqual(
      (['PAID_CLAIM', 'FREE_CLAIM', 'GRANT', 'REISSUE', null] as const).map(issuedViaLabel),
      ['Exchanged', 'Free', 'Gift', 'Reissued', 'Free or gift'],
    );
  });
});

describe('chainMarks', () => {
  it('shows the issue and the use once the chain has them', () => {
    assert.deepEqual(chainMarks({ status: 'REDEEMED', claimDigest: 'C', useDigest: 'U' }), {
      claimed: 'C',
      used: 'U',
    });
  });
  it('shows a waiting copy as pending, and a copy cancelled before the chain with no marker', () => {
    assert.deepEqual(chainMarks({ status: 'RESERVED', claimDigest: null, useDigest: null }), {
      claimed: 'pending',
      used: null,
    });
    assert.deepEqual(chainMarks({ status: 'CANCELLED', claimDigest: null, useDigest: null }), {
      claimed: null,
      used: null,
    });
  });
});

describe('performanceOf', () => {
  it('counts the use rate over copies that reached a member, and the points taken in', () => {
    const result = performanceOf(counts, 50);
    assert.equal(totalCopies(counts), 11);
    assert.equal(result.issued, 11);
    assert.equal(result.used, 4);
    assert.equal(result.useRate, 4 / 8);
    assert.equal(result.pointsTakenIn, 250);
    assert.equal(result.held, 3);
  });
  it('has no rate before any copy reached a member', () => {
    assert.equal(
      performanceOf({ ...counts, available: 0, redeemed: 0, expired: 0 }, 0).useRate,
      null,
    );
  });
});

describe('changedCopies', () => {
  it('points at copies whose status changed, and new ones once a list was shown', () => {
    const before = [
      { id: 'a', status: 'AVAILABLE' as const },
      { id: 'b', status: 'RESERVED' as const },
    ];
    const after = [
      { id: 'c', status: 'RESERVED' as const },
      { id: 'a', status: 'REDEEMED' as const },
      { id: 'b', status: 'RESERVED' as const },
    ];
    assert.deepEqual(changedCopies(before, after), ['c', 'a']);
    assert.deepEqual(changedCopies(undefined, after), []);
    assert.deepEqual(changedCopies([], after), []);
  });
});

describe('voucherTabOf', () => {
  it('reads a known tab and falls back to the overview', () => {
    assert.equal(voucherTabOf('copies'), 'copies');
    assert.equal(voucherTabOf('nope'), 'overview');
    assert.equal(voucherTabOf(null), 'overview');
  });
});

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import type { Reward } from '../src/app/rewards/domain/draft.ts';
import { giveBlockedReason } from '../src/app/rewards/domain/give.ts';
import { neverHeld, rewardPermissions, stageOf, STAGES } from '../src/app/rewards/domain/stage.ts';
import { intentsFor } from '../src/app/rewards/components/intents.ts';

const NOW = Date.parse('2026-12-13T08:00:00Z');
const owner = { owner: true, approvalRequired: false };
const developer = { owner: false, approvalRequired: false };

/** A live voucher, on-chain, that nobody has claimed yet. */
const voucher = (patch: Partial<Reward> = {}) =>
  ({
    id: 'v1',
    title: 'Free drink',
    status: 'ACTIVE',
    publishStatus: 'PUBLISHED',
    totalSupply: 100,
    claimedCount: 0,
    perMemberLimit: 1,
    startsAt: null,
    expiresAt: new Date(NOW + 30 * 24 * 60 * 60 * 1000).toISOString(),
    revocation: null,
    ...patch,
  }) as Reward;

const copies = (patch: Partial<NonNullable<Reward['copyCounts']>> = {}) => ({
  reserved: 0,
  available: 0,
  redeemed: 0,
  expired: 0,
  cancelled: 0,
  paid: 0,
  expiringSoon: 0,
  ...patch,
});

describe('revoking: only the Owner, only a published voucher nobody ever held', () => {
  it('offers Revoke to the Owner on a live, paused or closed voucher nobody holds', () => {
    assert.equal(rewardPermissions(voucher(), owner).revoke, true);
    assert.equal(rewardPermissions(voucher({ status: 'PAUSED' }), owner).revoke, true);
    assert.equal(rewardPermissions(voucher({ status: 'EXPIRED' }), owner).revoke, true);
    assert.ok(intentsFor(rewardPermissions(voucher(), owner)).includes('revoke'));
  });

  it('never offers it to a Business Developer', () => {
    assert.equal(rewardPermissions(voucher(), developer).revoke, false);
    assert.ok(!intentsFor(rewardPermissions(voucher(), developer)).includes('revoke'));
  });

  it('never offers it before the chain holds the terms', () => {
    for (const publishStatus of ['NOT_PUBLISHED', 'PUBLISHING', 'FAILED'] as const)
      assert.equal(
        rewardPermissions(voucher({ status: 'DRAFT', publishStatus }), owner).revoke,
        false,
      );
  });

  it('never offers it once anyone claimed or was given a copy, even a cancelled one', () => {
    assert.equal(rewardPermissions(voucher({ claimedCount: 1 }), owner).revoke, false);
    assert.equal(
      rewardPermissions(voucher({ copyCounts: copies({ cancelled: 1 }) }), owner).revoke,
      false,
    );
    assert.equal(neverHeld(voucher({ copyCounts: copies() })), true);
    // A write answers without copy counts: the claimed count is all there is.
    assert.equal(neverHeld(voucher({ copyCounts: undefined })), true);
  });

  it('shows a revoked voucher as Revoked, with nothing left to do but view or duplicate it', () => {
    const revoked = voucher({
      status: 'REVOKED',
      revocation: {
        revokedAt: '2026-12-13T07:00:00.000Z',
        revokedBy: { type: 'USER', id: 'owner-1' },
        reason: 'Wrong price',
      },
    });
    assert.equal(stageOf(revoked, NOW), 'revoked');
    assert.equal(STAGES.revoked.label, 'Revoked');
    assert.deepEqual(intentsFor(rewardPermissions(revoked, owner)), ['view', 'duplicate']);
    assert.match(giveBlockedReason(revoked, NOW)!, /revoked/i);
  });
});

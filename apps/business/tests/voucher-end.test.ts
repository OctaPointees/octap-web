import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import type { Reward } from '../src/app/rewards/domain/draft.ts';
import {
  activationFinalLine,
  endCopyLines,
  endDoneMessage,
} from '../src/app/rewards/domain/end.ts';
import { giveFinalLine, givenCopyDeadline } from '../src/app/rewards/domain/give.ts';
import { rewardPermissions } from '../src/app/rewards/domain/stage.ts';

const NOW = Date.parse('2026-12-10T08:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const none = { paidUnused: 0, freeUnused: 0, used: 0, pending: 0 };

const reward = (patch: Partial<Reward> = {}) =>
  ({
    id: 'v1',
    title: 'Free drink',
    status: 'ACTIVE',
    publishStatus: 'PUBLISHED',
    pointsCost: 100,
    totalSupply: 100,
    claimedCount: 12,
    startsAt: null,
    expiresAt: new Date(Date.now() + 30 * DAY).toISOString(),
    approval: null,
    endedEarly: null,
    ...patch,
  }) as Reward;

describe('End now: who sees it', () => {
  const owner = { owner: true, approvalRequired: false };

  it('the Owner ends a published voucher that is live, scheduled, paused or sold out', () => {
    assert.equal(rewardPermissions(reward(), owner).end, true);
    assert.equal(rewardPermissions(reward({ status: 'PAUSED' }), owner).end, true);
    assert.equal(rewardPermissions(reward({ status: 'DEPLETED' }), owner).end, true);
    const later = new Date(Date.now() + DAY).toISOString();
    assert.equal(rewardPermissions(reward({ startsAt: later }), owner).end, true);
  });

  it('never for a Business Developer, a draft, one publishing, expired or whose claims closed', () => {
    assert.equal(rewardPermissions(reward(), { owner: false, approvalRequired: false }).end, false);
    for (const patch of [
      { status: 'DRAFT', publishStatus: 'NOT_PUBLISHED' },
      { publishStatus: 'PUBLISHING' },
      { status: 'EXPIRED' },
      { expiresAt: new Date(Date.now() - DAY).toISOString() },
      // Paused or sold out past its window: ending by itself; Core would refuse.
      { status: 'PAUSED', expiresAt: new Date(Date.now() - DAY).toISOString() },
      { status: 'DEPLETED', expiresAt: new Date(Date.now() - DAY).toISOString() },
    ] as Partial<Reward>[])
      assert.equal(rewardPermissions(reward(patch), owner).end, false, JSON.stringify(patch));
  });

  it('a voucher the Owner ended early, bought with points, offers to refund the rest', () => {
    const ended = {
      status: 'EXPIRED',
      endedEarly: { endedAt: '2026-12-14T00:00:00Z', endedBy: null },
    };
    const counts = {
      reserved: 0,
      available: 2,
      redeemed: 0,
      expired: 0,
      cancelled: 3,
      paid: 5,
      expiringSoon: 0,
    };
    assert.equal(
      rewardPermissions(reward({ ...ended, copyCounts: counts } as Partial<Reward>), owner)
        .refundRest,
      true,
    );
    assert.equal(rewardPermissions(reward(ended as Partial<Reward>), owner).end, false);
    for (const patch of [
      { status: 'EXPIRED' },
      { ...ended, pointsCost: 0 },
      { ...ended, copyCounts: { ...counts, available: 0 } },
    ] as Partial<Reward>[])
      assert.equal(
        rewardPermissions(reward(patch), owner).refundRest,
        false,
        JSON.stringify(patch),
      );
    assert.equal(
      rewardPermissions(reward(ended as Partial<Reward>), { owner: false, approvalRequired: false })
        .refundRest,
      false,
    );
  });

  it('an expired voucher can still be duplicated', () => {
    assert.equal(rewardPermissions(reward({ status: 'EXPIRED' }), owner).duplicate, true);
  });
});

describe('End now: what the dialog says', () => {
  it('lists each kind of copy, and the refund changes what happens to the paid ones', () => {
    const copies = { paidUnused: 3, freeUnused: 1, used: 2, pending: 0 };
    assert.deepEqual(endCopyLines(copies, false), [
      '3 unused copies bought with points stay usable until they expire',
      '1 unused copy given or claimed for free stays usable until it expires',
      '2 used copies stay as they are',
    ]);
    assert.equal(
      endCopyLines(copies, true)[0],
      '3 unused copies bought with points are cancelled and their points refunded',
    );
    assert.deepEqual(endCopyLines({ ...none, pending: 1 }, false), [
      '1 copy still being verified is left as it is',
    ]);
    assert.deepEqual(endCopyLines(none, true), ['Nobody holds a copy yet.']);
  });

  it('says how many were refunded, and how many were not', () => {
    assert.equal(endDoneMessage({ refunded: 0, notRefunded: [] }), 'Voucher ended.');
    assert.equal(
      endDoneMessage({ refunded: 2, notRefunded: [] }),
      'Voucher ended. 2 copies refunded.',
    );
    assert.equal(
      endDoneMessage({ refunded: 1, notRefunded: [{ serialCode: 'S', reason: 'x' }] }),
      'Voucher ended. 1 refunded, 1 could not be refunded.',
    );
  });

  it('a retry only talks about the refund', () => {
    assert.equal(
      endDoneMessage({ refunded: 0, notRefunded: [] }, String, true),
      'Nothing left to refund.',
    );
    assert.equal(
      endDoneMessage({ refunded: 2, notRefunded: [] }, String, true),
      '2 copies refunded.',
    );
  });

  it('warns before activating: paid copies can be refunded, free ones never taken back', () => {
    assert.match(
      activationFinalLine({ pointsCost: 100 }),
      /can refund unused copies bought with points, never given ones/,
    );
    assert.match(
      activationFinalLine({ pointsCost: 0 }),
      /can't be taken back, even if it's ended early/,
    );
  });
});

describe('Give: the copy can not be taken back', () => {
  const closes = new Date(NOW + 30 * DAY).toISOString();

  it('lasts validForDays from now, never past the voucher closing, or until it closes', () => {
    assert.equal(
      givenCopyDeadline({ expiresAt: closes, validForDays: 7 }, NOW)?.toISOString(),
      new Date(NOW + 7 * DAY).toISOString(),
    );
    assert.equal(
      givenCopyDeadline({ expiresAt: closes, validForDays: 60 }, NOW)?.toISOString(),
      closes,
    );
    assert.equal(
      givenCopyDeadline({ expiresAt: closes, validForDays: null }, NOW)?.toISOString(),
      closes,
    );
    assert.equal(givenCopyDeadline({ expiresAt: null, validForDays: null }, NOW), null);
  });

  it('names the member once picked, and the deadline', () => {
    const at = (iso: string) => iso.slice(0, 10);
    assert.equal(
      giveFinalLine({ expiresAt: closes }, 'An', at, NOW),
      "Once given, it can't be taken back. An can use it until 2027-01-09.",
    );
    assert.equal(
      giveFinalLine({ expiresAt: closes }, null, at, NOW),
      "Once given, it can't be taken back. It can be used until 2027-01-09.",
    );
    assert.equal(
      giveFinalLine({ expiresAt: null }, null, at, NOW),
      "Once given, it can't be taken back. It never expires.",
    );
  });
});

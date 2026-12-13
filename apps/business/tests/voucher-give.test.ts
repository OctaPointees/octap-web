import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { OctapError } from '@octap/internal-sdk';
import type { Reward } from '../src/app/rewards/domain/draft.ts';
import {
  GIVE_REASON_MAX,
  giveBlockedReason,
  giveErrorMessage,
  givePicks,
  giveProgress,
  giveReasonError,
  giveStockLine,
  keepGiveKey,
} from '../src/app/rewards/domain/give.ts';

const NOW = Date.parse('2026-12-10T08:00:00Z');
const HOUR = 60 * 60 * 1000;

/** A live voucher, published on the ledger, with stock left: one that can be given. */
const voucher = (patch: Partial<Reward> = {}) =>
  ({
    id: 'v1',
    title: 'Free drink',
    status: 'ACTIVE',
    publishStatus: 'PUBLISHED',
    totalSupply: 100,
    claimedCount: 12,
    perMemberLimit: 1,
    startsAt: null,
    expiresAt: new Date(NOW + 30 * 24 * HOUR).toISOString(),
    ...patch,
  }) as Reward;

const http = (status: number | null, message = 'Core said no') =>
  new OctapError(message, status === null ? 'NETWORK_ERROR' : 'HTTP_ERROR', status);

describe('giveBlockedReason: only a voucher a member could get right now can be given', () => {
  it('lets a live voucher with stock be given', () => {
    assert.equal(giveBlockedReason(voucher(), NOW), null);
    assert.equal(giveBlockedReason(voucher({ totalSupply: null }), NOW), null);
  });
  it('says what to do for a voucher that is not live yet', () => {
    assert.match(
      giveBlockedReason(voucher({ status: 'DRAFT', publishStatus: null }), NOW)!,
      /not live/i,
    );
    assert.match(giveBlockedReason(voucher({ status: 'PAUSED' }), NOW)!, /resume/i);
    assert.match(
      giveBlockedReason(voucher({ startsAt: new Date(NOW + HOUR).toISOString() }), NOW)!,
      /not started/i,
    );
    assert.match(
      giveBlockedReason(voucher({ publishStatus: 'PUBLISHING' }), NOW)!,
      /not verified/i,
    );
  });
  it('refuses once no stock is left, even before Core marks it sold out', () => {
    assert.match(giveBlockedReason(voucher({ status: 'DEPLETED' }), NOW)!, /stock/i);
    assert.match(giveBlockedReason(voucher({ claimedCount: 100 }), NOW)!, /stock/i);
  });
  it('refuses when claims close within 24 hours, as Core does', () => {
    const closing = (hours: number) =>
      giveBlockedReason(voucher({ expiresAt: new Date(NOW + hours * HOUR).toISOString() }), NOW);
    assert.match(closing(23)!, /24 hours/);
    assert.equal(closing(25), null);
    assert.match(giveBlockedReason(voucher({ status: 'EXPIRED' }), NOW)!, /closed|ended/i);
  });
});

describe('giveReasonError: a reason is required, at most 500 characters after trimming', () => {
  it('requires one', () => {
    assert.match(giveReasonError('')!, /reason/i);
    assert.match(giveReasonError('   \n ')!, /reason/i);
  });
  it('counts the trimmed text against the limit', () => {
    assert.equal(GIVE_REASON_MAX, 500);
    assert.equal(giveReasonError('Birthday treat'), undefined);
    assert.equal(giveReasonError(` ${'a'.repeat(500)} `), undefined);
    assert.match(giveReasonError('a'.repeat(501))!, /500/);
  });
});

describe('giveStockLine: stock left and the per-member limit, before giving', () => {
  it('shows what is left and how many one member may hold', () => {
    assert.equal(giveStockLine(voucher()), '88 of 100 left · Up to 1 per member');
    assert.equal(
      giveStockLine(voucher({ totalSupply: null, perMemberLimit: null })),
      'No stock limit · No per-member limit',
    );
  });
});

describe('givePicks: members a search found', () => {
  const member = (id: string, patch: Record<string, unknown> = {}) => ({
    id,
    displayName: `Member ${id}`,
    email: null,
    phoneNumber: null,
    status: 'ACTIVE',
    ...patch,
  });
  it('lists each member once, in the order Core found them', () => {
    const picks = givePicks([member('a'), member('b'), member('a')]);
    assert.deepEqual(
      picks.map((pick) => pick.id),
      ['a', 'b'],
    );
  });
  it('names a member without a name by their email, with the email as detail only beside a name', () => {
    const [unnamed, named] = givePicks([
      member('a', { displayName: null, email: 'lan@example.com' }),
      member('b', { email: 'binh@example.com' }),
    ]);
    assert.equal(unnamed.name, 'lan@example.com');
    assert.equal(unnamed.detail, undefined);
    assert.equal(named.detail, 'binh@example.com');
  });
  it('shows a blocked member but does not let them be picked', () => {
    const [pick] = givePicks([member('a', { status: 'BLOCKED' })]);
    assert.equal(pick.disabled, true);
    assert.match(pick.note!, /blocked/i);
  });
});

describe('giveErrorMessage: Core refusals in business words', () => {
  const ctx = { memberName: 'Lan', perMemberLimit: 1 };
  it('names the per-member limit for a 409', () => {
    assert.match(giveErrorMessage(http(409), ctx), /Lan already has.*1/);
  });
  it('explains each voucher state Core refuses', () => {
    assert.match(giveErrorMessage(http(400, 'Voucher is completely depleted'), ctx), /stock/i);
    assert.match(
      giveErrorMessage(http(400, 'Voucher is not active (current status: PAUSED)'), ctx),
      /live/i,
    );
    assert.match(giveErrorMessage(http(400, 'Voucher has not started'), ctx), /started/i);
    assert.match(
      giveErrorMessage(http(400, 'Voucher expires too soon to be issued'), ctx),
      /24 hours/,
    );
  });
  it('explains a member who cannot hold vouchers yet, or is blocked', () => {
    assert.match(giveErrorMessage(http(400, 'Member has no linked Sui address'), ctx), /Lan/);
    assert.match(giveErrorMessage(http(403), ctx), /blocked/i);
  });
  it('promises a retry gives nothing twice when Core did not answer', () => {
    assert.match(giveErrorMessage(http(null), ctx), /try again/i);
    assert.match(giveErrorMessage(http(503), ctx), /try again/i);
  });
});

describe('keepGiveKey: a retry after no answer reuses the key, so Core resumes instead of giving twice', () => {
  it('keeps the key only when the outcome is unknown', () => {
    assert.equal(keepGiveKey(http(null)), true);
    assert.equal(keepGiveKey(http(502)), true);
    assert.equal(keepGiveKey(http(400)), false);
    assert.equal(keepGiveKey(http(409)), false);
  });
});

describe('giveProgress: the dialog follows the copy until the ledger has it', () => {
  it('waits while the copy is issuing, and finishes once it is recorded', () => {
    assert.equal(giveProgress(undefined), 'issuing');
    assert.equal(giveProgress({ status: 'RESERVED', claimDigest: null }), 'issuing');
    assert.equal(giveProgress({ status: 'AVAILABLE', claimDigest: '0xabc' }), 'recorded');
  });
  it('reports a copy that was cancelled before the ledger recorded it', () => {
    assert.equal(giveProgress({ status: 'CANCELLED', claimDigest: null }), 'failed');
  });
});

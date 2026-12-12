import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  boostFromText,
  boostLabel,
  campaignView,
  describeBoost,
  describeFigures,
  figuresWindow,
  boostedEarnsLink,
  takesVouchers,
  transitionsFor,
} from '../src/app/campaigns/domain/campaigns.ts';

const now = Date.parse('2026-12-03T12:00:00.000Z');
const window = { startsAt: '2026-12-01T12:00:00.000Z', endsAt: '2026-12-07T12:00:00.000Z' };
const past = { startsAt: '2026-11-01T00:00:00.000Z', endsAt: '2026-11-07T00:00:00.000Z' };

describe('campaigns (OCT-350)', () => {
  it('reads Ended once the window passes, without waiting for Core', () => {
    assert.equal(campaignView({ status: 'ACTIVE', ...window }, now), 'ACTIVE');
    assert.equal(campaignView({ status: 'ACTIVE', ...past }, now), 'ENDED');
    assert.equal(campaignView({ status: 'PAUSED', ...past }, now), 'ENDED');
    assert.equal(campaignView({ status: 'DRAFT', ...past }, now), 'EXPIRED');
    assert.equal(campaignView({ status: 'ARCHIVED', ...past }, now), 'ARCHIVED');
  });

  it("offers only the Owner's transitions Core accepts, and only Archive for an expired draft", () => {
    assert.deepEqual(transitionsFor({ status: 'DRAFT', ...window }, now), ['activate', 'archive']);
    assert.deepEqual(transitionsFor({ status: 'ACTIVE', ...window }, now), [
      'pause',
      'end',
      'archive',
    ]);
    assert.deepEqual(transitionsFor({ status: 'PAUSED', ...window }, now), [
      'resume',
      'end',
      'archive',
    ]);
    assert.deepEqual(transitionsFor({ status: 'DRAFT', ...past }, now), ['archive']);
    assert.deepEqual(transitionsFor({ status: 'ACTIVE', ...past }, now), ['archive']);
    assert.deepEqual(transitionsFor({ status: 'ARCHIVED', ...window }, now), []);
  });

  it('takes new vouchers only while it has not ended or been archived', () => {
    assert.equal(takesVouchers({ status: 'DRAFT', ...window }, now), true);
    assert.equal(takesVouchers({ status: 'PAUSED', ...window }, now), true);
    assert.equal(takesVouchers({ status: 'ACTIVE', ...past }, now), false);
    assert.equal(takesVouchers({ status: 'ENDED', ...window }, now), false);
    assert.equal(takesVouchers({ status: 'ARCHIVED', ...window }, now), false);
  });

  it('reads a typed boost as basis points, within 1x and 10x', () => {
    assert.equal(boostFromText(''), null);
    assert.equal(boostFromText('2'), 20_000);
    assert.equal(boostFromText('1.5x'), 15_000);
    assert.equal(boostFromText('10'), 100_000);
    assert.equal(boostFromText('1'), undefined);
    assert.equal(boostFromText('10.01'), undefined);
    assert.equal(boostFromText('two'), undefined);
  });

  it('describes the boost in the merchant’s words', () => {
    assert.equal(boostLabel(20_000), '2x');
    assert.equal(boostLabel(15_000), '1.5x');
    assert.equal(
      describeBoost({ multiplierBps: 20_000, ...window }),
      '2x points from 1 Dec to 7 Dec 2026',
    );
    assert.equal(
      describeBoost({ multiplierBps: null, ...window }),
      'No earn boost: it groups vouchers',
    );
  });

  it('sums up what a campaign did, and says when Core counted only the last year', () => {
    const figures = {
      boostedEarns: 1,
      boostedPoints: 1250,
      vouchersClaimed: 12,
      vouchersRedeemed: 7,
    };
    const { from } = figuresWindow(now);
    assert.equal(Date.parse(from), now - 365 * 86_400_000);
    assert.equal(
      describeFigures({ multiplierBps: 20_000, ...window }, figures, from),
      '1 boosted earn, 1.250 points · 12 vouchers claimed, 7 used',
    );
    assert.equal(
      describeFigures({ multiplierBps: null, ...window }, figures, from),
      '12 vouchers claimed, 7 used',
    );
    assert.equal(
      describeFigures({ multiplierBps: null, startsAt: '2025-01-01T00:00:00.000Z' }, figures, from),
      '12 vouchers claimed, 7 used in the last 12 months',
    );
  });
});

describe('a campaign’s results open the earns they count (W-7)', () => {
  const id = 'c9c90000-0000-4000-8000-000000000009';
  const figures = figuresWindow(now);

  it('opens the confirmed earns the campaign boosted, like the figure counts them', () => {
    assert.deepEqual(
      boostedEarnsLink({ id, startsAt: '2026-11-27T00:00:00.000Z' }, figures.from, figures.to),
      {
        campaign: id,
        type: 'earn',
        status: 'confirmed',
      },
    );
  });

  it('keeps to the figures’ 12 months when the campaign started before them', () => {
    assert.deepEqual(
      boostedEarnsLink({ id, startsAt: '2025-06-01T00:00:00.000Z' }, figures.from, figures.to),
      {
        campaign: id,
        type: 'earn',
        status: 'confirmed',
        from: figures.from.slice(0, 10),
        to: figures.to.slice(0, 10),
      },
    );
  });
});

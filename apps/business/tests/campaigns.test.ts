import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  addableVouchers,
  boostFromText,
  campaignChanges,
  editableFields,
  boostLabel,
  campaignView,
  describeBoost,
  describeFigures,
  figuresWindow,
  pictureProblem,
  picturesEditable,
  boostedEarnsLink,
  takesVouchers,
  transitionsFor,
  windowProblem,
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

describe('windowProblem', () => {
  const now = Date.parse('2026-12-13T10:30:45Z');
  const at = (ms: number) => new Date(now + ms);
  const HOUR = 3_600_000;

  it('takes a window from the current minute on', () => {
    assert.equal(windowProblem(at(HOUR), at(48 * HOUR), now), null);
    // The time field has no seconds: 10:30 is still "now" at 10:30:45.
    assert.equal(windowProblem(at(-45_000), at(HOUR), now), null);
  });

  it('refuses a start in the past and a window that is over', () => {
    assert.equal(windowProblem(at(-HOUR), at(HOUR), now), "It can't start in the past.");
    assert.equal(windowProblem(at(-2 * HOUR), at(-HOUR), now), 'It must end in the future.');
    assert.equal(windowProblem(at(2 * HOUR), at(HOUR), now), 'It must end after it starts.');
    assert.equal(windowProblem(new Date('x'), at(HOUR), now), 'Pick when it starts and ends.');
  });
});

describe('campaign edits and vouchers', () => {
  const now = Date.parse('2026-12-03T12:00:00.000Z');
  const window = { startsAt: '2026-12-01T12:00:00.000Z', endsAt: '2026-12-07T12:00:00.000Z' };
  const past = { startsAt: '2026-11-01T00:00:00.000Z', endsAt: '2026-11-07T00:00:00.000Z' };

  it('lets anyone edit a draft, only the Owner an approved one, and never its start or boost', () => {
    assert.equal(editableFields({ status: 'DRAFT', ...window }, false, now).length, 6);
    assert.equal(editableFields({ status: 'DRAFT', ...past }, false, now).length, 6);
    assert.deepEqual(editableFields({ status: 'ACTIVE', ...window }, true, now), [
      'name',
      'description',
      'endsAt',
      'autoApply',
    ]);
    assert.deepEqual(editableFields({ status: 'PAUSED', ...window }, false, now), []);
    assert.deepEqual(editableFields({ status: 'ACTIVE', ...past }, true, now), []);
    assert.deepEqual(editableFields({ status: 'ARCHIVED', ...window }, true, now), []);
  });

  it('sends only what changed, comparing times by the moment', () => {
    const campaign = {
      name: 'Tết',
      description: null,
      ...window,
      multiplierBps: 20_000,
      autoApply: false,
    };
    assert.deepEqual(
      campaignChanges(campaign, {
        ...campaign,
        startsAt: '2026-12-01T19:00:00+07:00',
        endsAt: '2026-12-09T12:00:00.000Z',
        autoApply: true,
      }),
      { endsAt: '2026-12-09T12:00:00.000Z', autoApply: true },
    );
    assert.deepEqual(campaignChanges(campaign, campaign), {});
  });

  it('offers to add vouchers from no campaign or another, never expired or archived ones', () => {
    const vouchers = [
      { id: 'a', campaignId: null, status: 'DRAFT' },
      { id: 'b', campaignId: 'other', status: 'ACTIVE' },
      { id: 'c', campaignId: 'this', status: 'ACTIVE' },
      { id: 'd', campaignId: null, status: 'EXPIRED' },
      { id: 'e', campaignId: null, status: 'ARCHIVED' },
    ] as const;
    assert.deepEqual(
      addableVouchers([...vouchers], 'this').map((voucher) => voucher.id),
      ['a', 'b'],
    );
  });

  it('leaves out a voucher whose campaign is closed: a closed campaign keeps its vouchers', () => {
    const vouchers = [
      { id: 'a', campaignId: null, status: 'DRAFT' },
      { id: 'b', campaignId: 'open', status: 'ACTIVE' },
      { id: 'c', campaignId: 'ended', status: 'ACTIVE' },
    ] as const;
    assert.deepEqual(
      addableVouchers([...vouchers], 'this', new Set(['ended'])).map((voucher) => voucher.id),
      ['a', 'b'],
    );
  });
});

describe('campaign pictures', () => {
  it('lets anyone change a draft, only the Owner an approved one, and nobody an ended one', () => {
    assert.equal(picturesEditable({ status: 'DRAFT' }, false), true);
    assert.equal(picturesEditable({ status: 'ACTIVE' }, false), false);
    assert.equal(picturesEditable({ status: 'ACTIVE' }, true), true);
    assert.equal(picturesEditable({ status: 'PAUSED' }, true), true);
    assert.equal(picturesEditable({ status: 'ENDED' }, true), false);
    assert.equal(picturesEditable({ status: 'ARCHIVED' }, true), false);
  });

  it('takes a JPEG, PNG or WebP of up to 5 MB, as Core does', () => {
    assert.equal(pictureProblem({ type: 'image/webp', size: 5 * 1024 * 1024 }), null);
    assert.match(pictureProblem({ type: 'image/png', size: 5 * 1024 * 1024 + 1 }) ?? '', /5 MB/);
    assert.match(pictureProblem({ type: 'image/svg+xml', size: 10 }) ?? '', /JPEG, PNG or WebP/);
    assert.notEqual(pictureProblem({ type: 'image/gif', size: 10 }), null);
  });
});

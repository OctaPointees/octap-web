import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  customPeriod,
  hasActivity,
  MAX_DAYS,
  presetPeriod,
  share,
  whatToWatch,
  type ProgramSummary,
} from '../src/app/insights/domain/insights.ts';

/** A summary with every figure at zero, changed by `parts`. */
function summary(parts: {
  circulation?: Partial<ProgramSummary['circulation']>;
  engagement?: Partial<ProgramSummary['engagement']>;
  vouchers?: Partial<ProgramSummary['vouchers']>;
}): ProgramSummary {
  return {
    from: '2026-11-01T00:00:00.000Z',
    to: '2026-12-01T00:00:00.000Z',
    circulation: { earned: 0, redeemed: 0, reversed: 0, net: 0, ...parts.circulation },
    engagement: { activeMembers: 0, enrolledMembers: 0, ...parts.engagement },
    vouchers: { claimed: 0, redeemed: 0, expiredUnused: 0, ...parts.vouchers },
    dailyTrend: [],
  };
}

describe('insights period (OCT-351)', () => {
  it('counts a preset back from now', () => {
    const now = Date.parse('2026-11-29T12:00:00Z');
    assert.deepEqual(presetPeriod('7d', now), {
      from: '2026-11-22T12:00:00.000Z',
      to: '2026-11-29T12:00:00.000Z',
    });
  });

  it('turns two dates into a window that includes both, midnight to midnight UTC', () => {
    assert.deepEqual(customPeriod('2026-11-01', '2026-11-30'), {
      period: { from: '2026-11-01T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z' },
      error: null,
    });
    // A single day is a full day.
    assert.deepEqual(customPeriod('2026-11-05', '2026-11-05').period, {
      from: '2026-11-05T00:00:00.000Z',
      to: '2026-11-06T00:00:00.000Z',
    });
  });

  it('refuses dates in the wrong order, missing ones, and windows Core would refuse', () => {
    assert.match(customPeriod('2026-11-10', '2026-11-01').error ?? '', /on or before/);
    assert.match(customPeriod('', '2026-11-01').error ?? '', /both dates/);
    assert.equal(customPeriod('2025-11-29', '2026-11-29').error, null); // 366 days
    assert.match(customPeriod('2025-11-28', '2026-11-29').error ?? '', new RegExp(`${MAX_DAYS}`));
  });
});

describe('insights figures (OCT-351)', () => {
  it('rounds shares and has none without a total', () => {
    assert.equal(share(1, 3), 33);
    assert.equal(share(5, 0), null);
  });

  it('only counts a period as active when something happened in it', () => {
    assert.equal(hasActivity(summary({ engagement: { enrolledMembers: 40 } })), false);
    assert.equal(hasActivity(summary({ circulation: { earned: 10, net: 10 } })), true);
    assert.equal(hasActivity(summary({ vouchers: { expiredUnused: 2 } })), true);
  });

  it('flags high reversals and expired vouchers first, then low use', () => {
    const watch = whatToWatch(
      summary({
        circulation: { earned: 1000, redeemed: 100, reversed: 120, net: 780 },
        engagement: { activeMembers: 5, enrolledMembers: 100 },
        vouchers: { claimed: 10, redeemed: 2, expiredUnused: 4 },
      }),
    );
    assert.deepEqual(
      watch.map(({ tone, text }) => [tone, text.split('.')[0]]),
      [
        ['warning', 'Reversals are 12% of points earned'],
        ['warning', '40% of claimed vouchers expired unused'],
        ['info', 'Only 10% of points earned were redeemed'],
        ['info', 'Only 5% of enrolled members were active'],
      ],
    );
  });

  it('flags nothing for a healthy period, or for figures it cannot compare', () => {
    const healthy = summary({
      circulation: { earned: 1000, redeemed: 600, reversed: 10, net: 390 },
      engagement: { activeMembers: 60, enrolledMembers: 100 },
      vouchers: { claimed: 20, redeemed: 15, expiredUnused: 1 },
    });
    assert.deepEqual(whatToWatch(healthy), []);
    assert.deepEqual(whatToWatch(summary({})), []);
  });
});

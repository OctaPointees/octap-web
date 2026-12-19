import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import type { ConsoleIssuanceBudgetReadResponse } from '@octap/internal-sdk';
import {
  fromDraft,
  isDirty,
  parsePercents,
  toDraft,
  type BudgetAlertSettings,
} from '../src/app/settings/domain/budgetAlerts.ts';
import { budgetAttention } from '../src/app/dashboard/domain/insights.ts';
import { expiryBars, expiryWindow } from '../src/app/insights/domain/pointsExpiry.ts';

const DEFAULTS: BudgetAlertSettings = {
  usedPercents: [80, 95],
  daysLeft: 14,
  dailyPoints: null,
  quietHours: null,
  email: true,
};

describe('budget alert percentages', () => {
  it('reads commas, spaces and % signs, lowest first and each once', () => {
    assert.deepEqual(parsePercents('95, 80%  80;50'), [50, 80, 95]);
  });

  it('refuses none, a value outside 1–99, a fraction and more than five', () => {
    for (const text of ['', ' , ', '0', '100', '80.5', 'eighty', '10,20,30,40,50,60'])
      assert.equal(typeof parsePercents(text), 'string', text);
    assert.deepEqual(parsePercents('10,20,30,40,50'), [10, 20, 30, 40, 50]);
  });
});

describe('the budget alerts form', () => {
  it('round-trips the defaults unchanged, and is not dirty until edited', () => {
    const draft = toDraft(DEFAULTS);
    assert.deepEqual(fromDraft(draft).settings, DEFAULTS);
    assert.equal(isDirty(draft, DEFAULTS), false);
    assert.equal(isDirty({ ...draft, email: false }, DEFAULTS), true);
  });

  it('sends null for an alert switched off, whatever its field holds', () => {
    const draft = { ...toDraft(DEFAULTS), daysOn: false, days: 'nonsense' };
    assert.equal(fromDraft(draft).settings?.daysLeft, null);
  });

  it('says what is wrong with each field and sends nothing', () => {
    const result = fromDraft({
      ...toDraft(DEFAULTS),
      percents: '120',
      days: '366',
      dailyOn: true,
      daily: '0',
      quietOn: true,
      quiet: '169',
    });
    assert.equal(result.settings, null);
    assert.deepEqual(Object.keys(result.errors ?? {}).sort(), [
      'daily',
      'days',
      'percents',
      'quiet',
    ]);
  });
});

const budget = (patch: Partial<ConsoleIssuanceBudgetReadResponse>) =>
  ({
    warningThreshold: null,
    topUpHeadroom: 0,
    awaiting: { earns: 0, points: 0, topUpNeeded: 0, capRaiseNeeded: 0, oldestExpiresAt: null },
    ...patch,
  }) as ConsoleIssuanceBudgetReadResponse;

describe('budgetAttention', () => {
  it('puts waiting earns first, as an error, even with no percentage reached', () => {
    const item = budgetAttention(
      budget({
        awaiting: {
          earns: 2,
          points: 900,
          topUpNeeded: 900,
          capRaiseNeeded: 0,
          oldestExpiresAt: null,
        },
      }),
    );
    assert.equal(item?.tone, 'error');
    assert.match(item?.detail ?? '', /900/);
  });

  it('is a warning below 95% and an error from 95%, whatever percentages the Owner chose', () => {
    assert.equal(budgetAttention(budget({ warningThreshold: 60 }))?.tone, 'warning');
    assert.equal(budgetAttention(budget({ warningThreshold: 97 }))?.tone, 'error');
    assert.equal(budgetAttention(budget({})), null);
  });
});

describe('points expiry chart', () => {
  it('holds its window still within the hour, so the query keeps one key', () => {
    const at = Date.parse('2026-12-18T10:05:00Z');
    assert.deepEqual(expiryWindow('DAY', at), expiryWindow('DAY', at + 50 * 60_000));
    assert.notDeepEqual(expiryWindow('DAY', at), expiryWindow('WEEK', at));
  });

  it('draws expired then expiring per period, and marks the period holding now', () => {
    const { data, today } = expiryBars({
      from: '2026-12-16T00:00:00Z',
      to: '2026-12-19T00:00:00Z',
      now: '2026-12-17T12:00:00Z',
      bucket: 'DAY',
      timeZone: 'UTC',
      series: [
        { start: '2026-12-16T00:00:00Z', expired: 40, expiring: 0 },
        { start: '2026-12-17T00:00:00Z', expired: 5, expiring: 10 },
        { start: '2026-12-18T00:00:00Z', expired: 0, expiring: 70 },
      ],
      expires: true,
      held: 0,
      expiredUnused: 0,
      expiringIn30Days: 0,
      expiringIn7Days: 0,
      unusedAtExpiryPercent: null,
    });
    assert.deepEqual(
      data.map((bar) => bar.values),
      [
        [40, 0],
        [5, 10],
        [0, 70],
      ],
    );
    assert.equal(today, data[1].label);
  });
});

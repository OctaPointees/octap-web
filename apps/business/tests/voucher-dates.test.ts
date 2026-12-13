import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { localDay } from '@octap/shared/utils';
import {
  dayToIso,
  emptyDraft,
  planInput,
  toRewardInput,
  type RewardDraft,
} from '../src/app/rewards/domain/draft';

const DAY = 86_400_000;
// 10:30:45 local time on some day, so "today" has a midnight that has passed.
const now = new Date(2026, 11, 13, 10, 30, 45).getTime();
const today = localDay(now);
const yesterday = localDay(now - DAY);
const nextWeek = localDay(now + 7 * DAY);

const draft = (dates: Partial<RewardDraft>): RewardDraft => ({
  ...emptyDraft('FREE_ITEM'),
  useCase: 'gift',
  title: 'Free coffee',
  code: 'COFFEE',
  pointsCost: '0',
  item: 'Coffee',
  ...dates,
});

describe('voucher dates: none in the past', () => {
  it('refuses a new opening day before today', () => {
    const { input, errors } = toRewardInput(draft({ startsOn: yesterday }), { now });
    assert.equal(input, undefined);
    assert.equal(errors.startsOn, 'Pick today or a later day');
  });

  it('opens today from the current minute, as Core refuses a start in the past', () => {
    const { input } = toRewardInput(draft({ startsOn: today, closesOn: nextWeek }), { now });
    assert.equal(input?.startsAt, new Date(now - 45_000).toISOString());
    assert.equal(input?.expiresAt, dayToIso(nextWeek, 'end'));
  });

  it('opens a later day at its start', () => {
    const { input } = toRewardInput(draft({ startsOn: nextWeek }), { now });
    assert.equal(input?.startsAt, dayToIso(nextWeek, 'start'));
  });

  it('keeps a saved day that has passed, sent back exactly as saved', () => {
    const saved = { startsAt: new Date(now - 2 * DAY).toISOString(), expiresAt: null };
    const { input, errors } = toRewardInput(draft({ startsOn: localDay(now - 2 * DAY) }), {
      now,
      saved,
    });
    assert.deepEqual(errors, {});
    assert.equal(input?.startsAt, saved.startsAt);
  });

  it('refuses moving a saved day to another past day', () => {
    const saved = { startsAt: new Date(now - 2 * DAY).toISOString(), expiresAt: null };
    const { errors } = toRewardInput(draft({ startsOn: yesterday }), { now, saved });
    assert.equal(errors.startsOn, 'Pick today or a later day');
  });

  it('refuses a closing day in the past', () => {
    const { errors } = toRewardInput(draft({ closesOn: yesterday }), { now });
    assert.match(errors.closesOn ?? '', /at least 24 hours/);
  });
});

describe('voucher dates: import and plan preview', () => {
  it('sends an import row opening today with no opening day, the same each time', () => {
    const { input, errors } = toRewardInput(draft({ startsOn: today }), { now, today: 'empty' });
    assert.deepEqual(errors, {});
    assert.equal(input?.startsAt, null);
  });

  it('shows the plan a saved start that has passed as no start', () => {
    const saved = { startsAt: new Date(now - 2 * DAY).toISOString(), expiresAt: null };
    const { input } = toRewardInput(draft({ startsOn: localDay(now - 2 * DAY) }), { now, saved });
    assert.equal(planInput(input, now)?.startsAt, null);
    const later = toRewardInput(draft({ startsOn: nextWeek }), { now }).input;
    assert.equal(planInput(later, now)?.startsAt, later?.startsAt);
  });
});

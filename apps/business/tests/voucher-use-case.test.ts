import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  applyUseCase,
  closesTooSoon,
  pointsContext,
  voucherUseCase,
  USE_CASES,
  type UseCase,
} from '../src/app/rewards/domain/useCase.ts';

const fresh = {
  useCase: '' as UseCase | '',
  pointsCost: '',
  totalSupply: '',
  perMemberLimit: '1',
  expiry: 'closes' as 'closes' | 'days',
  validForDays: '',
};

describe('voucherUseCase', () => {
  it('reads the saved use case first', () => {
    assert.equal(
      voucherUseCase({ metadata: { useCase: 'giveaway' }, pointsCost: 500 }),
      'giveaway',
    );
  });

  it('guesses for vouchers saved without one', () => {
    assert.equal(voucherUseCase({ metadata: null, pointsCost: 500 }), 'exchange');
    assert.equal(voucherUseCase({ pointsCost: 0, campaignId: 'c1' }), 'giveaway');
    assert.equal(voucherUseCase({ pointsCost: 0, campaignId: null }), 'gift');
    assert.equal(voucherUseCase({ metadata: { useCase: 'other' }, pointsCost: 0 }), 'gift');
  });
});

describe('applyUseCase', () => {
  it('fills in the defaults of the first choice', () => {
    const exchange = applyUseCase(fresh, 'exchange');
    assert.deepEqual(
      { ...exchange, useCase: undefined },
      { ...USE_CASES.exchange.defaults, useCase: undefined },
    );
    assert.equal(exchange.useCase, 'exchange');
  });

  it('always sets one per member unless the merchant changed it', () => {
    for (const useCase of ['exchange', 'gift', 'giveaway'] as const)
      assert.equal(applyUseCase(fresh, useCase).perMemberLimit, '1');
    const own = applyUseCase({ ...applyUseCase(fresh, 'exchange'), perMemberLimit: '3' }, 'gift');
    assert.equal(own.perMemberLimit, '3');
  });

  it('keeps what the merchant typed when switching', () => {
    const typed = { ...applyUseCase(fresh, 'exchange'), totalSupply: '500', validForDays: '60' };
    const giveaway = applyUseCase(typed, 'giveaway');
    assert.equal(giveaway.totalSupply, '500');
    assert.equal(giveaway.validForDays, '60');
    // The expiry mode was still the default, so it follows the new choice.
    assert.equal(giveaway.expiry, 'closes');
  });

  it('makes free use cases cost 0 points, and asks again for points when going back', () => {
    const exchange = { ...applyUseCase(fresh, 'exchange'), pointsCost: '4000' };
    const gift = applyUseCase(exchange, 'gift');
    assert.equal(gift.pointsCost, '0');
    assert.equal(gift.totalSupply, '', 'a gift has no stock by default');
    assert.equal(applyUseCase(gift, 'exchange').pointsCost, '');
  });
});

describe('closesTooSoon', () => {
  const now = new Date('2026-12-10T12:00:00').getTime();

  it('needs a full day of use after now', () => {
    assert.equal(closesTooSoon('2026-12-10', now), true);
    assert.equal(closesTooSoon('2026-12-11', now), false, '36 hours to the end of the 11th');
    const lateNight = new Date('2026-12-11T01:00:00').getTime();
    assert.equal(closesTooSoon('2026-12-11', lateNight), true, 'under 23 hours left');
  });

  it('accepts no closing date', () => {
    assert.equal(closesTooSoon('', now), false);
  });
});

describe('pointsContext', () => {
  it('turns points into money with the program figures', () => {
    // 1% earn (100 points per 10,000 ₫), 1 point = 1 ₫, a 30,000 ₫ offer for 4,000 points.
    assert.deepEqual(
      pointsContext({ points: 4000, earnBps: 100, pointValueVnd: 1, offerVnd: 30000 }),
      {
        worthVnd: 4000,
        spendVnd: 400000,
        returnRate: 0.075,
      },
    );
  });

  it('uses the point value the Owner set', () => {
    // 1 point = 100 ₫ off, 1% earn rate.
    const context = pointsContext({ points: 40, earnBps: 100, pointValueVnd: 100 });
    assert.equal(context.worthVnd, 4000);
    // floor(400,000 / 100) × 100 / 10,000 = 40 points.
    assert.equal(context.spendVnd, 400000);
  });

  it('leaves out what the program does not give', () => {
    assert.deepEqual(pointsContext({ points: 4000 }), {
      worthVnd: null,
      spendVnd: null,
      returnRate: null,
    });
    assert.equal(pointsContext({ points: 4000, earnBps: 0, offerVnd: 1 }).spendVnd, null);
    assert.equal(pointsContext({ points: 0, earnBps: 100, pointValueVnd: 1 }).worthVnd, null);
  });
});

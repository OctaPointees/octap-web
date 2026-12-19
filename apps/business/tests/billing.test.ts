import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  bannerFor,
  buyablePlans,
  countdown,
  hasFeature,
  featureLostMessage,
  featuresLost,
  limitShortfalls,
  metersOf,
  meterTone,
  shownPrice,
  shownTotal,
  orderStateAt,
  pendingOrder,
  purchaseTiming,
  termRange,
  usagePercent,
  type LicenseDto,
  type LicenseOrderDto,
  type LicensePlanDto,
  type LicenseUsage,
} from '../src/app/billing/domain/license.ts';

const limits = { transactionsMonthly: 1000, members: 500, apiKeys: 5, teamMembers: null };

const license = (extra: Partial<LicenseDto> = {}): LicenseDto => ({
  id: 'lic1',
  organizationId: 'org',
  planId: 'growth',
  tier: 'GROWTH',
  planName: 'Growth',
  entitlements: { features: ['webhooks', 'assistant'], limits },
  source: 'PURCHASE',
  startsAt: '2026-12-01T00:00:00Z',
  endsAt: '2027-06-01T00:00:00Z',
  graceEndsAt: '2027-06-08T00:00:00Z',
  state: 'ACTIVE',
  daysLeft: 180,
  ...extra,
});

const usage = (extra: Partial<LicenseUsage> = {}): LicenseUsage => ({
  periodStart: '2026-12-01T00:00:00Z',
  periodEnd: '2027-01-01T00:00:00Z',
  transactionsMonthly: 100,
  members: 10,
  apiKeys: 1,
  teamMembers: 2,
  ...extra,
});

const plan = (extra: Partial<LicensePlanDto>): LicensePlanDto => ({
  id: 'p',
  tier: 'STARTER',
  name: 'Starter',
  monthlyPriceVnd: 990_000,
  listPriceVnd: null,
  termMonthsAllowed: [3, 6, 12],
  durationDays: null,
  entitlements: { features: [], limits },
  purchasable: true,
  active: true,
  createdAt: '',
  updatedAt: '',
  ...extra,
});

const format = (iso: string) => iso.slice(0, 10);

describe('usage', () => {
  it('rounds the percent down, as Core does', () => {
    assert.equal(usagePercent(799, 1000), 79);
    assert.equal(usagePercent(800, 1000), 80);
    assert.equal(usagePercent(1100, 1000), 110);
    assert.equal(usagePercent(3, null), null);
  });

  it('tones meters at 80 and 100', () => {
    assert.equal(meterTone(79), 'neutral');
    assert.equal(meterTone(80), 'warning');
    assert.equal(meterTone(100), 'error');
    assert.equal(meterTone(null), 'neutral');
  });

  it('lets transactions run to 110% and the rest to 100%', () => {
    const meters = metersOf(limits, usage());
    assert.equal(meters[0].capPercent, 110);
    assert.equal(meters[1].capPercent, 100);
    assert.equal(meters[3].percent, null);
  });
});

describe('features', () => {
  it('never gates without a license', () => {
    assert.equal(hasFeature(null, 'mcp'), true);
    assert.equal(hasFeature(license(), 'mcp'), false);
    assert.equal(hasFeature(license(), 'webhooks'), true);
  });
});

describe('buying', () => {
  it('offers only active, purchasable plans with a term, by tier', () => {
    const plans = buyablePlans([
      plan({ id: 'g', tier: 'GROWTH' }),
      plan({ id: 's', tier: 'STARTER' }),
      plan({ id: 'trial', tier: 'TRIAL', purchasable: false }),
      plan({ id: 'old', active: false }),
      plan({ id: 'none', termMonthsAllowed: [] }),
    ]);
    assert.deepEqual(
      plans.map((p) => p.id),
      ['s', 'g'],
    );
  });

  it('shows the list price when a plan has one, and the real price otherwise', () => {
    const tokenPriced = plan({ monthlyPriceVnd: 9000, listPriceVnd: 990_000 });
    assert.equal(shownPrice(tokenPriced), 990_000);
    assert.equal(shownTotal(tokenPriced, 3), 2_970_000);
    assert.equal(shownPrice(plan({})), 990_000);
  });

  it('renews the same or a lower tier from the end of the license in force', () => {
    assert.deepEqual(purchaseTiming(license(), 'GROWTH'), {
      kind: 'RENEWAL',
      startsAt: '2027-06-01T00:00:00Z',
      bonusDays: false,
    });
    assert.equal(purchaseTiming(license({ state: 'GRACE' }), 'STARTER').kind, 'RENEWAL');
  });

  it('starts an upgrade when paid, with bonus days only for a bought license', () => {
    assert.deepEqual(purchaseTiming(license(), 'ENTERPRISE'), {
      kind: 'UPGRADE',
      startsAt: null,
      bonusDays: true,
    });
    assert.equal(purchaseTiming(license({ source: 'TRIAL' }), 'ENTERPRISE').bonusDays, false);
  });

  it('starts when paid once expired, or with no license', () => {
    assert.equal(purchaseTiming(license({ state: 'EXPIRED' }), 'STARTER').kind, 'NEW');
    assert.equal(purchaseTiming(null, 'STARTER').startsAt, null);
  });

  it('warns about limits below current use, but not transactions', () => {
    const small = { transactionsMonthly: 10, members: 5, apiKeys: 5, teamMembers: 1 };
    assert.deepEqual(
      limitShortfalls(small, usage()).map((s) => s.key),
      ['members', 'teamMembers'],
    );
  });

  it('warns about the features the new plan lacks, and says nothing for an upgrade', () => {
    const current = license({
      entitlements: { features: ['webhooks', 'membership.levels'], limits },
    });
    assert.deepEqual(
      featuresLost(current, plan({ entitlements: { features: ['webhooks'], limits } })),
      ['membership.levels'],
    );
    assert.deepEqual(
      featuresLost(
        current,
        plan({ entitlements: { features: ['webhooks', 'membership.levels', 'mcp'], limits } }),
      ),
      [],
    );
    assert.deepEqual(featuresLost(null, plan({})), []);
    assert.equal(
      featureLostMessage('Starter', 'membership.levels'),
      "Starter doesn't include Membership levels. When it starts, customers keep their levels, but earns get no extra points and the level settings are locked.",
    );
    assert.equal(
      featureLostMessage('Starter', 'webhooks'),
      "Starter doesn't include Webhooks: what exists keeps working, new ones are refused.",
    );
  });
});

describe('orders', () => {
  const order = (extra: Partial<LicenseOrderDto> = {}) =>
    ({
      id: 'o1',
      state: 'PENDING',
      expiresAt: '2026-12-03T12:00:00Z',
      ...extra,
    }) as LicenseOrderDto;
  const now = Date.parse('2026-12-03T10:00:00Z');

  it('reads a pending order past its 24 hours as expired', () => {
    assert.equal(orderStateAt(order(), now), 'PENDING');
    assert.equal(orderStateAt(order(), Date.parse('2026-12-03T12:00:00Z')), 'EXPIRED');
    assert.equal(orderStateAt(order({ state: 'PAID' }), now + 1e9), 'PAID');
  });

  it('finds the one waiting to be paid', () => {
    assert.equal(
      pendingOrder([order({ id: 'a', state: 'PAID' }), order({ id: 'b' })], now)?.id,
      'b',
    );
    assert.equal(pendingOrder(undefined, now), null);
  });

  it('counts down to the expiry', () => {
    assert.equal(countdown('2026-12-03T12:00:00Z', now), '02:00:00');
    assert.equal(countdown('2026-12-03T09:00:00Z', now), '00:00:00');
  });
});

describe('term', () => {
  it('writes the year once when both ends share it', () => {
    assert.equal(termRange('2026-06-26T05:00:00Z', '2026-12-26T05:00:00Z'), '26 Jun → 26 Dec 2026');
    assert.equal(
      termRange('2026-11-14T05:00:00Z', '2027-05-14T05:00:00Z'),
      '14 Nov 2026 → 14 May 2027',
    );
  });
});

describe('banner', () => {
  it('shows nothing for a healthy license or none', () => {
    assert.equal(bannerFor(license(), usage(), format), null);
    assert.equal(bannerFor(null, null, format), null);
  });

  it('puts an expired license first, and it cannot be dismissed', () => {
    const banner = bannerFor(
      license({ state: 'EXPIRED', daysLeft: 0 }),
      usage({ transactionsMonthly: 2000 }),
      format,
    );
    assert.equal(banner?.tone, 'error');
    assert.equal(banner?.dismissible, false);
  });

  it('says when grace ends', () => {
    const banner = bannerFor(license({ state: 'GRACE', daysLeft: 0 }), usage(), format);
    assert.match(banner?.title ?? '', /2027-06-08/);
  });

  it('puts transactions over the limit before the end coming', () => {
    const banner = bannerFor(
      license({ daysLeft: 5 }),
      usage({ transactionsMonthly: 1000 }),
      format,
    );
    assert.match(banner?.id ?? '', /tx100/);
  });

  it('warns 30, 7 and 1 days ahead', () => {
    assert.equal(bannerFor(license({ daysLeft: 30 }), usage(), format)?.tone, 'info');
    assert.equal(bannerFor(license({ daysLeft: 7 }), usage(), format)?.id, 'lic1:days7');
    assert.equal(bannerFor(license({ daysLeft: 1 }), usage(), format)?.id, 'lic1:days1');
  });

  it('warns at 80% of a limit', () => {
    const banner = bannerFor(license(), usage({ members: 400 }), format);
    assert.equal(banner?.tone, 'warning');
    assert.match(banner?.title ?? '', /80% of your plan's members/);
  });
});

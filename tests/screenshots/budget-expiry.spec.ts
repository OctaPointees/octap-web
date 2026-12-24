import { expect, test, type Page } from '@playwright/test';
import { startOnMenu, stubUnmockedCore } from '../google-login/core';

/**
 * Budget alerts and points expiry against fake Core data, at 1440x900: Insights, and the program
 * settings as the Owner (with earns waiting for budget) and as a Business Developer. The files land
 * in test-results/budget-expiry-screens/, named by SCREENS_TAG (before/after).
 */

const OUT = 'test-results/budget-expiry-screens';
const TAG = process.env.SCREENS_TAG ?? 'after';
const BUSINESS = 'http://localhost:5182';
const ORG = 'org-1';
const DAY = 86_400_000;
const now = Date.now();
const at = (ms: number) => new Date(ms).toISOString();
const midnight = Date.UTC(
  new Date(now).getUTCFullYear(),
  new Date(now).getUTCMonth(),
  new Date(now).getUTCDate(),
);

test.use({ viewport: { width: 1440, height: 900 } });

/** A repeatable wobble, so every run draws the same bars. */
const wave = (i: number) => Math.abs(Math.sin(i * 0.7) + Math.sin(i * 0.23)) / 2;

const circulation = (earned: number, redeemed: number) => ({
  earned,
  redeemed,
  reversed: 300,
  net: earned - redeemed - 300,
});

const insights = {
  from: at(midnight - 30 * DAY),
  to: at(midnight + DAY),
  previous: { from: at(midnight - 60 * DAY), to: at(midnight - 30 * DAY) },
  circulation: { current: circulation(412_000, 268_000), previous: circulation(355_000, 230_000) },
  activeMembers: { current: 61, previous: 54 },
  vouchers: {
    current: { claimed: 535, redeemed: 402, expiredUnused: 38 },
    previous: { claimed: 470, redeemed: 351, expiredUnused: 41 },
  },
  budget: { remaining: 1_250_000, capacity: 10_000_000, earnedPerDay: 13_700, daysLeft: 91 },
  expiringSoon: { days: 7, vouchers: 12 },
  segments: {
    asOf: at(now),
    active: 61,
    lapsing: 14,
    dormant: 9,
    neverTransacted: 16,
    enrolled: 100,
    activeDays: 30,
    dormantDays: 90,
  },
  topVouchers: [],
  pointsExpiry: {
    expires: true,
    held: 1_184_000,
    expiredUnused: 42_300,
    expiringIn30Days: 96_500,
    expiringIn7Days: 18_200,
    unusedAtExpiryPercent: 31,
  },
  signals: [{ code: 'POINTS_EXPIRING', value: 18_200 }],
};

/** Each period's expired (before now) and expiring (from now) points. */
function expiryReport(url: URL) {
  const bucket = (url.searchParams.get('bucket') ?? 'DAY') as 'DAY' | 'WEEK' | 'MONTH';
  const from = Date.parse(url.searchParams.get('from')!);
  const to = Date.parse(url.searchParams.get('to')!);
  const step = { DAY: DAY, WEEK: 7 * DAY, MONTH: 30 * DAY }[bucket];
  const series = [];
  for (
    let start = midnight - Math.floor((midnight - from) / step) * step, i = 0;
    start < to;
    start += step, i++
  ) {
    const past = start + step <= now;
    const size = Math.round((step / DAY) * 1200 * (0.4 + wave(i)));
    series.push({
      start: at(start),
      expired: past ? size : start <= now ? Math.round(size / 3) : 0,
      expiring: past ? 0 : size,
    });
  }
  return {
    from: at(from),
    to: at(to),
    now: at(now),
    bucket,
    timeZone: 'Asia/Ho_Chi_Minh',
    series,
    ...insights.pointsExpiry,
  };
}

const budget = {
  organizationId: ORG,
  remaining: 1_250_000,
  initialBudget: 1_000_000,
  capacity: 10_000_000,
  budgetCap: 12_000_000,
  topUpHeadroom: 2_000_000,
  warningThreshold: 80,
  usedPercent: 88,
  awaiting: {
    earns: 3,
    points: 4_200,
    topUpNeeded: 4_200,
    capRaiseNeeded: 0,
    oldestExpiresAt: at(now + 2 * DAY + 5 * 3_600_000),
  },
  shards: [],
  recentTopUps: [],
  observedAt: at(now),
};

async function signIn(page: Page, persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER') {
  const identity = {
    user: {
      id: 'u1',
      email: 'owner@example.com',
      fullName: 'Lan Nguyen',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [{ organizationId: ORG, name: 'Highland Bean', slug: 'coffee', persona }],
    expiresAt: at(now + DAY),
  };
  const org = (path: string) => `**/v1/console/organizations/${ORG}${path}`;
  const unmocked: string[] = [];
  await stubUnmockedCore(page);
  // Routes added later answer first: this sees only what no mock below answers.
  await page.route(
    (url) => url.pathname.startsWith('/v1/'),
    (route) => {
      unmocked.push(new URL(route.request().url()).pathname);
      return route.fallback();
    },
  );
  await startOnMenu(page, 'business');
  await page.route('**/v1/console/me', (route) => route.fulfill({ json: identity }));
  await page.route('**/v1/console/organization-requests', (route) => route.fulfill({ json: [] }));
  await page.route(org(''), (route) =>
    route.fulfill({
      json: {
        id: ORG,
        name: 'Highland Bean',
        slug: 'coffee',
        status: 'ACTIVE',
        persona,
        program: process.env.NO_PROGRAM
          ? null
          : {
              status: 'ACTIVE',
              earnBps: 100,
              pointValueVnd: 1,
              expiryMonths: 12,
              noticeDays: 7,
              initialBudget: 1_000_000,
              budgetCap: 12_000_000,
              policyVersion: 1,
            },
        legalName: 'Highland Bean Co., Ltd',
        taxId: null,
        organizationType: 'COMPANY',
        representativeName: null,
        logoUrl: null,
        voucherApprovalRequired: false,
        timeZone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
      },
    }),
  );
  await page.route(org('/analytics/insights*'), (route) => route.fulfill({ json: insights }));
  await page.route(org('/analytics/points-expiry*'), (route) =>
    route.fulfill({ json: expiryReport(new URL(route.request().url())) }),
  );
  await page.route(org('/budget'), (route) => route.fulfill({ json: budget }));
  await page.route(org('/budget/alerts'), (route) =>
    route.fulfill({
      json: {
        organizationId: ORG,
        updatedAt: at(now - 3 * DAY),
        usedPercents: [70, 80, 95],
        daysLeft: 14,
        dailyPoints: 50_000,
        quietHours: null,
        email: true,
      },
    }),
  );
  await page.route(org('/api-credentials'), (route) => route.fulfill({ json: [] }));
  const request = (id: string, requestType: string, payload: unknown, days: number) => ({
    id,
    requestType,
    status: 'APPLIED',
    payload,
    requestedById: 'u1',
    requestReason: null,
    reviewReason: null,
    reviewReasonCode: null,
    reviewedAt: at(now - days * DAY),
    appliedWithoutReview: true,
    createdAt: at(now - days * DAY),
    command: null,
  });
  await page.route(org('/change-requests*'), (route) =>
    route.fulfill({
      json: {
        items: process.env.NO_PROGRAM
          ? []
          : [
              request('r3', 'BUDGET_TOP_UP', { amount: 500_000 }, 3),
              request('r2', 'UPDATE_EARN_RATE', { earnBps: 100 }, 20),
              request('r1', 'PROVISION_PROGRAM', { earnBps: 150, pointValueVnd: 1 }, 60),
            ],
        nextCursor: null,
      },
    }),
  );
  const version = (v: number, change: string, earnBps: number, days: number) => ({
    version: v,
    change,
    earnBps,
    pointValueVnd: 1,
    expiryMonths: 12,
    expiryDays: null,
    noticeDays: 7,
    announcedAt: at(now - days * DAY),
    effectiveAt: at(now - days * DAY),
    favourable: true,
  });
  await page.route(org('/program/rules'), (route) =>
    route.fulfill({
      json: {
        current: version(2, 'EARN_RATE', 100, 13),
        upcoming: [
          {
            ...version(3, 'POINT_EXPIRY', 100, -5),
            expiryMonths: 6,
            announcedAt: at(now - 2 * DAY),
            favourable: false,
          },
        ],
        history: [version(1, 'SET_UP', 150, 60)],
      },
    }),
  );
  await page.route(org('/vouchers*'), (route) => route.fulfill({ json: [] }));
  await page.route(org('/analytics/summary*'), (route) =>
    route.fulfill({
      json: {
        from: insights.from,
        to: insights.to,
        circulation: insights.circulation.current,
        engagement: { activeMembers: 61, enrolledMembers: 100 },
        vouchers: insights.vouchers.current,
        dailyTrend: Array.from({ length: 30 }, (_, i) => ({
          start: at(midnight - (29 - i) * DAY),
          earned: Math.round(9000 + 6000 * wave(i)),
          redeemed: Math.round(6000 + 4000 * wave(i + 3)),
        })),
      },
    }),
  );
  await page.route(org('/notifications/summary'), (route) =>
    route.fulfill({
      json: { unread: 2, openItems: { total: 0, byKind: {} }, lastReadSequence: 0 },
    }),
  );
  await page.route(org('/license'), (route) =>
    route.fulfill({
      json: {
        organizationId: ORG,
        license: {
          id: 'lic-1',
          organizationId: ORG,
          planId: 'plan-growth',
          tier: 'GROWTH',
          planName: 'Growth',
          entitlements: {
            features: ['webhooks', 'voucher.batches'],
            limits: { transactionsMonthly: 10_000, members: 5_000, apiKeys: 10, teamMembers: null },
          },
          source: 'PURCHASE',
          startsAt: at(now - 160 * DAY),
          endsAt: at(now + 200 * DAY),
          graceEndsAt: at(now + 207 * DAY),
          state: 'ACTIVE',
          daysLeft: 200,
        },
        usage: null,
      },
    }),
  );
  return unmocked;
}

async function settle(page: Page) {
  // Charts are loaded on demand and numbers roll in: let both settle.
  await page.waitForTimeout(2500);
  await page.mouse.move(0, 0);
}

test('insights: points expiry', async ({ page }) => {
  const unmocked = await signIn(page, 'BUSINESS_OWNER');
  await page.goto(`${BUSINESS}/organizations/coffee/insights`);
  await expect(page.getByRole('heading', { name: 'Insights' }).first()).toBeVisible();
  await settle(page);
  await page.screenshot({ path: `${OUT}/${TAG}-insights.png` });
  const expiry = page.getByText('Points expiry').first();
  if (await expiry.count()) {
    await expiry.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 250);
    await settle(page);
    await page.screenshot({ path: `${OUT}/${TAG}-insights-points-expiry.png` });
  }
  await page.screenshot({ path: `${OUT}/${TAG}-insights-full.png`, fullPage: true });
  console.log(`unmocked (insights): ${[...new Set(unmocked)].join(', ')}`);
});

for (const [persona, name] of [
  ['BUSINESS_OWNER', 'owner'],
  ['BUSINESS_DEVELOPER', 'developer'],
] as const) {
  test(`program settings: budget alerts, as ${name}`, async ({ page }) => {
    const unmocked = await signIn(page, persona);
    await page.goto(`${BUSINESS}/organizations/coffee/program`);
    if (!process.env.NO_PROGRAM) await expect(page.getByText('Earn rate').first()).toBeVisible();
    await settle(page);
    await page.screenshot({ path: `${OUT}/${TAG}-program-${name}.png` });
    const toggle = page.getByRole('button', { name: /^(Edit|View) alerts$/ });
    if (await toggle.count()) await toggle.click();
    const alerts = page.getByRole('heading', { name: 'Budget alerts' }).last();
    if (await alerts.count()) {
      // The card's top under the header, so the meter, waiting earns and alerts all show.
      await alerts.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.mouse.wheel(0, -90);
      await settle(page);
      await page.screenshot({ path: `${OUT}/${TAG}-program-${name}-alerts.png` });
    }
    await page.screenshot({ path: `${OUT}/${TAG}-program-${name}-full.png`, fullPage: true });
    console.log(`unmocked (program ${name}): ${[...new Set(unmocked)].join(', ')}`);
  });
}

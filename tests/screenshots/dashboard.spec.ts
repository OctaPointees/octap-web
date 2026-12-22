import { expect, test, type Page } from '@playwright/test';
import { startOnMenu, stubUnmockedCore } from '../google-login/core';

/**
 * The Business dashboard with fake Core data, as on a 1920x1080 screen at 110% browser zoom: a CSS
 * viewport of 1745x982 at a device scale of 1.1, so the file is 1920x1080. The file lands in
 * test-results/dashboard-screens/.
 */

const OUT = 'test-results/dashboard-screens';
const BUSINESS = 'http://localhost:5182';
const ORG = 'org-1';
const DAY = 86_400_000;
const now = Date.now();
const at = (ms: number) => new Date(ms).toISOString();
const today = Date.UTC(
  new Date(now).getUTCFullYear(),
  new Date(now).getUTCMonth(),
  new Date(now).getUTCDate(),
);

test.use({ viewport: { width: 1745, height: 982 }, deviceScaleFactor: 1.1 });

/** A repeatable wobble, so every run draws the same days. */
const wave = (i: number, seed: number) =>
  (Math.sin(i * 0.9 + seed) + Math.sin(i * 0.37 + seed * 2)) / 2;

/** 70 days of points: busier at weekends, growing over time, with some quiet days. */
const dailyTrend = Array.from({ length: 70 }, (_, k) => {
  const i = 69 - k;
  const start = today - i * DAY;
  const weekend = [0, 6].includes(new Date(start).getUTCDay()) ? 1.5 : 1;
  const growth = 1 + (69 - i) / 90;
  const quiet = i % 11 === 4;
  const earned = quiet ? 0 : Math.round((900 + 600 * wave(i, 1)) * weekend * growth);
  const redeemed = quiet ? 0 : Math.round((520 + 480 * wave(i, 4)) * growth);
  return { start: at(start), earned: Math.max(earned, 0), redeemed: Math.max(redeemed, 0) };
});

const names = ['An', 'Bao', 'Chi', 'Dung', 'Giang', 'Hai', 'Khanh', 'Linh', 'Minh', 'Nga'];
/** How many days ago member i joined: more joined recently, unevenly. */
const joined = (i: number) => Math.floor(84 * Math.pow((i * 0.618) % 1, 1.6));
const members = Array.from({ length: 100 }, (_, i) => ({
  id: `m-${i}`,
  organizationId: ORG,
  externalMemberId: i % 3 ? `pos-${1000 + i}` : null,
  email: i % 2 ? `${names[i % 10].toLowerCase()}${i}@example.com` : null,
  phoneNumber: i % 4 ? `+8490000${String(i).padStart(4, '0')}` : null,
  fullName: `${names[i % 10]} ${['Tran', 'Le', 'Pham', 'Vo'][i % 4]}`,
  status: i % 23 === 0 ? 'BLOCKED' : 'ACTIVE',
  joinedAt: at(now - joined(i) * DAY),
  createdAt: at(now - joined(i) * DAY),
  updatedAt: at(now - DAY),
}));

const voucher = (
  id: string,
  title: string,
  points: number,
  claimed: number,
  supply: number | null,
  status: string,
  terms: Record<string, unknown>,
) => ({
  id,
  organizationId: ORG,
  code: id.toUpperCase(),
  title,
  description: null,
  pointsCost: points,
  discountType: null,
  discountValue: null,
  terms: { schema: 'octap.benefit.v1', ...terms },
  publishStatus: status === 'DRAFT' ? 'NOT_PUBLISHED' : 'PUBLISHED',
  suiTermsId: status === 'DRAFT' ? null : `0x${id.padEnd(8, '0')}`,
  totalSupply: supply,
  perMemberLimit: null,
  claimedCount: claimed,
  status,
  startsAt: null,
  expiresAt: at(now + 30 * DAY),
  validForDays: null,
  metadata: null,
  campaignId: null,
  createdAt: at(now - 20 * DAY),
  updatedAt: at(now - DAY),
});

const vouchers = [
  voucher('latte', 'Free latte', 400, 168, 200, 'ACTIVE', { kind: 'FREE_ITEM', item: 'Latte' }),
  {
    ...voucher('drink-20', '20% off any drink', 300, 142, 300, 'ACTIVE', { kind: 'PERCENT_OFF' }),
    discountType: 'PERCENTAGE',
    discountValue: 20,
  },
  voucher('welcome', 'Welcome drink', 100, 130, 500, 'ACTIVE', {
    kind: 'FREE_ITEM',
    item: 'Any drink',
  }),
  voucher('delivery', 'Free delivery', 200, 34, null, 'ACTIVE', { kind: 'FREE_SHIPPING' }),
  voucher('cake', 'Free cake slice', 500, 61, 100, 'PAUSED', {
    kind: 'FREE_ITEM',
    item: 'Cake slice',
  }),
  voucher('b1g1', 'Buy 1 get 1 milk tea', 650, 0, 150, 'DRAFT', {
    kind: 'BUY_X_GET_Y',
    buyQuantity: 1,
    getQuantity: 1,
    item: 'Milk tea',
  }),
];

const campaigns = [
  {
    id: 'cmp-tet',
    organizationId: ORG,
    name: 'Tet week',
    description: null,
    status: 'ACTIVE',
    startsAt: at(now - 3 * DAY),
    endsAt: at(now + 4 * DAY),
    multiplierBps: 20_000,
    earnBoostLive: true,
    createdByUserId: 'u1',
    approvedByUserId: null,
    approvedAt: null,
    createdAt: at(now - 20 * DAY),
    updatedAt: at(now - 2 * DAY),
  },
];

async function signIn(page: Page) {
  const identity = {
    user: {
      id: 'u1',
      email: 'owner@example.com',
      fullName: 'Lan Nguyen',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [
      { organizationId: ORG, name: 'Highland Bean', slug: 'coffee', persona: 'BUSINESS_OWNER' },
    ],
    expiresAt: at(now + DAY),
  };
  const org = (path: string) => `**/v1/console/organizations/${ORG}${path}`;
  await stubUnmockedCore(page);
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
        persona: 'BUSINESS_OWNER',
        program: {
          status: 'ACTIVE',
          earnBps: 100,
          pointValueVnd: 1,
          expiryDays: 365,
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
  await page.route(org('/analytics/summary*'), (route) => {
    const url = new URL(route.request().url());
    const from = Date.parse(url.searchParams.get('from') ?? at(today - 63 * DAY));
    const days = dailyTrend.filter((day) => Date.parse(day.start) >= from);
    const earned = days.reduce((sum, day) => sum + day.earned, 0);
    const redeemed = days.reduce((sum, day) => sum + day.redeemed, 0);
    return route.fulfill({
      json: {
        from: at(from),
        to: at(now),
        circulation: { earned, redeemed, reversed: 420, net: earned - redeemed - 420 },
        engagement: { activeMembers: 61, enrolledMembers: 100 },
        vouchers: { claimed: 535, redeemed: 402, expiredUnused: 38 },
        dailyTrend: days,
      },
    });
  });
  await page.route(org('/budget'), (route) =>
    route.fulfill({
      json: {
        organizationId: ORG,
        remaining: 7_420_000,
        initialBudget: 1_000_000,
        capacity: 10_000_000,
        budgetCap: 12_000_000,
        topUpHeadroom: 2_000_000,
        warningThreshold: null,
        shards: [],
        recentTopUps: [],
        observedAt: at(now),
      },
    }),
  );
  await page.route(org('/members*'), (route) =>
    route.fulfill({ json: { items: members, nextCursor: null } }),
  );
  await page.route(org('/vouchers*'), (route) => route.fulfill({ json: vouchers }));
  await page.route(org('/campaigns*'), (route) => route.fulfill({ json: campaigns }));
  await page.route(org('/api-credentials'), (route) => route.fulfill({ json: [] }));
  await page.route(org('/change-requests*'), (route) => route.fulfill({ json: [] }));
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
}

test('business dashboard at 1920x1080, 110% zoom', async ({ page }) => {
  await signIn(page);
  await page.goto(`${BUSINESS}/organizations/coffee`);
  await expect(page.getByText('Earned and redeemed').first()).toBeVisible();
  // Charts are loaded on demand and numbers roll in: let both settle.
  await page.waitForTimeout(2500);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${OUT}/dashboard-1920x1080-110.png` });
  await page.screenshot({ path: `${OUT}/dashboard-1920x1080-110-full.png`, fullPage: true });
});

/** The Request log with a day of fake calls: the summary card above the list of calls. */
test('request log at 1920x1080, 110% zoom', async ({ page }) => {
  await signIn(page);
  const org = (path: string) => `**/v1/console/organizations/${ORG}${path}`;
  const credential = {
    id: 'key-1',
    name: 'Checkout',
    keyPrefix: 'octap_live_ab12',
    scopes: ['write'],
    status: 'ACTIVE',
    environment: 'LIVE',
    createdAt: at(now - 30 * DAY),
    lastUsedAt: at(now - 60_000),
    blocked: false,
  };
  await page.route(org('/api-credentials'), (route) => route.fulfill({ json: [credential] }));
  const routes = [
    '/v1/credits/earn',
    '/v1/rewards/vouchers/use',
    '/v1/members',
    '/v1/credits/redeem/reserve',
  ];
  await page.route(org('/request-logs/summary*'), (route) =>
    route.fulfill({
      json: {
        from: at(now - DAY),
        to: at(now),
        totals: {
          requests: 1284,
          succeeded: 1219,
          clientErrors: 58,
          serverErrors: 7,
          errorRate: 65 / 1284,
          latencyMs: { p50: 84, p95: 312, p99: 840 },
        },
        byCategory: [],
        byRoute: [],
        byCredential: [],
      },
    }),
  );
  await page.route(org('/request-logs/timeseries*'), (route) =>
    route.fulfill({
      json: {
        from: at(now - DAY),
        to: at(now),
        interval: '1h',
        buckets: Array.from({ length: 24 }, (_, i) => {
          const requests = Math.round(40 + 30 * wave(i, 2) + (i > 8 && i < 21 ? 25 : 0));
          return {
            start: at(now - (24 - i) * 3_600_000),
            requests,
            succeeded: requests - (i % 5) - (i % 7 === 0 ? 2 : 0),
            clientErrors: i % 5,
            serverErrors: i % 7 === 0 ? 2 : 0,
            p95LatencyMs: 300,
          };
        }),
      },
    }),
  );
  await page.route(org('/request-logs/errors*'), (route) =>
    route.fulfill({
      json: [
        ['POST', '/v1/credits/earn', 409, 'ORDER_ALREADY_EARNED', 31],
        ['POST', '/v1/rewards/vouchers/use', 422, 'VOUCHER_EXPIRED', 14],
        ['GET', '/v1/members/:id', 404, 'MEMBER_NOT_FOUND', 9],
        ['POST', '/v1/credits/redeem/reserve', 503, 'CHAIN_UNAVAILABLE', 7],
        ['POST', '/v1/credits/earn', 400, 'VALIDATION_FAILED', 4],
      ].map(([method, route, statusCode, errorCode, count], i) => ({
        method,
        route,
        statusCode,
        errorCode,
        errorMessage: null,
        count,
        firstSeenAt: at(now - DAY),
        lastSeenAt: at(now - (i + 1) * 600_000),
        lastRequestId: `req-err-${i}`,
      })),
    }),
  );
  await page.route(org('/request-logs?*'), (route) =>
    route.fulfill({
      json: {
        items: Array.from({ length: 20 }, (_, i) => ({
          requestId: `req-${i}`,
          method: i % 3 ? 'POST' : 'GET',
          route: routes[i % 4],
          path: routes[i % 4],
          statusCode: i % 6 === 2 ? 409 : 200,
          latencyMs: 60 + ((i * 37) % 300),
          category: 'CREDITS',
          errorCode: i % 6 === 2 ? 'ORDER_ALREADY_EARNED' : null,
          errorMessage: null,
          credential: {
            id: 'key-1',
            name: 'Checkout',
            keyPrefix: 'octap_live_ab12',
            environment: 'LIVE',
          },
          userAgent: 'octap-sdk/0.10.1',
          createdAt: at(now - i * 180_000),
        })),
        page: 1,
        limit: 20,
        total: 1284,
      },
    }),
  );
  await page.goto(`${BUSINESS}/organizations/coffee/request-log`);
  await expect(page.getByText('Error rate').first()).toBeVisible();
  await page.waitForTimeout(2000);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${OUT}/request-log-1920x1080-110.png` });
  // A figure filters the list, and shows it does; a chosen filter is marked, the rest faint.
  await page.getByRole('button', { name: /Error rate/ }).click();
  await page.waitForTimeout(800);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${OUT}/request-log-filtered-1920x1080-110.png` });
});

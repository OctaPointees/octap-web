import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore } from '../google-login/core';

/**
 * Screenshots of the System Admin's billing pages (OCT-332): Licenses, Transfers and Plans, with
 * fake Core data. The files land in test-results/admin-billing-screens/.
 */

const OUT = 'test-results/admin-billing-screens';
const ADMIN = 'http://localhost:5183';
const DAY = 86_400_000;
const now = Date.now();
const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

const LIMITS = {
  TRIAL: { transactionsMonthly: 1_000, members: 200, apiKeys: 1, teamMembers: 2 },
  STARTER: { transactionsMonthly: 10_000, members: 2_000, apiKeys: 3, teamMembers: 5 },
  GROWTH: { transactionsMonthly: 100_000, members: 20_000, apiKeys: 10, teamMembers: 20 },
  ENTERPRISE: { transactionsMonthly: null, members: null, apiKeys: null, teamMembers: null },
} as const;
type Tier = keyof typeof LIMITS;

const PLANS = [
  { tier: 'TRIAL', name: 'Trial', price: 0, terms: [1], days: 30, features: [] },
  {
    tier: 'STARTER',
    name: 'Starter',
    price: 490_000,
    terms: [1, 6, 12],
    days: null,
    features: ['webhooks'],
  },
  {
    tier: 'GROWTH',
    name: 'Growth',
    price: 1_490_000,
    terms: [1, 6, 12],
    days: null,
    features: ['webhooks', 'voucher.batches', 'membership.levels', 'sandbox'],
  },
  {
    tier: 'ENTERPRISE',
    name: 'Enterprise',
    price: 4_990_000,
    terms: [12],
    days: null,
    features: [
      'webhooks',
      'voucher.batches',
      'voucher.approval',
      'membership.levels',
      'sandbox',
      'assistant',
      'mcp',
    ],
  },
].map((plan, index) => ({
  id: `plan-${plan.tier.toLowerCase()}`,
  tier: plan.tier,
  name: plan.name,
  monthlyPriceVnd: plan.price,
  termMonthsAllowed: plan.terms,
  durationDays: plan.days,
  entitlements: { features: plan.features, limits: LIMITS[plan.tier as Tier] },
  purchasable: plan.tier !== 'ENTERPRISE',
  active: true,
  createdAt: iso(-200 * DAY + index * DAY),
  updatedAt: iso(-20 * DAY),
}));

const usage = (tier: Tier, share: number) => {
  const one = (allowed: number | null, used: number) => ({
    used,
    allowed,
    percent: allowed ? Math.round((used / allowed) * 100) : null,
  });
  const limits = LIMITS[tier];
  const of = (allowed: number | null, fallback: number) =>
    Math.round((allowed ?? fallback) * share);
  return {
    transactionsMonthly: one(limits.transactionsMonthly, of(limits.transactionsMonthly, 240_000)),
    members: one(limits.members, of(limits.members, 31_000)),
    apiKeys: one(limits.apiKeys, Math.max(1, of(limits.apiKeys, 14))),
    teamMembers: one(limits.teamMembers, Math.max(1, of(limits.teamMembers, 26))),
  };
};

const LICENSES = (
  [
    ['Highland Bean', 'GROWTH', 'ACTIVE', 142, 0.86, 'PURCHASE', 12],
    ['Northstar Market', 'ENTERPRISE', 'ACTIVE', 301, 0.4, 'ADMIN', 0],
    ['Saigon Books', 'STARTER', 'ACTIVE', 9, 0.97, 'PURCHASE', 41],
    ['Lotus Spa', 'STARTER', 'GRACE', -2, 0.62, 'PURCHASE', 0],
    ['Pho 24/7', 'TRIAL', 'ACTIVE', 18, 0.21, 'TRIAL', 0],
    ['Mekong Bikes', 'STARTER', 'EXPIRED', -31, 0.05, 'PURCHASE', 0],
    ['Thread & Co.', null, 'NONE', 0, 0, null, 0],
  ] as const
).map(([name, tier, state, daysLeft, share, source, refused], index) => ({
  organizationId: `0b6c1a52-0000-4000-8000-00000000000${index + 1}`,
  organizationName: name,
  license: tier
    ? {
        id: `lic-${index + 1}`,
        planId: `plan-${tier.toLowerCase()}`,
        tier,
        planName: PLANS.find((plan) => plan.tier === tier)?.name ?? tier,
        source,
        startsAt: iso((daysLeft - 365) * DAY),
        endsAt: iso(daysLeft * DAY),
        graceEndsAt: iso((daysLeft + 7) * DAY),
        daysLeft,
      }
    : null,
  state,
  periodStart: tier ? iso(-12 * DAY) : null,
  periodEnd: tier ? iso(18 * DAY) : null,
  // No license: nothing used, nothing allowed.
  usage: tier
    ? usage(tier, share)
    : {
        transactionsMonthly: { used: 0, allowed: null, percent: null },
        members: { used: 0, allowed: null, percent: null },
        apiKeys: { used: 0, allowed: null, percent: null },
        teamMembers: { used: 0, allowed: null, percent: null },
      },
  usagePercent: tier && tier !== 'ENTERPRISE' ? Math.round(share * 100) : null,
  refusedThisMonth: { transactions: refused, resources: refused ? 2 : 0 },
}));

const TRANSFERS = (
  [
    ['UNMATCHED', 1_470_000, 'CK OCTAP GROWTH THANG 12', null, null, -0.1],
    ['UNMATCHED', 500_000, 'chuyen tien octap', null, null, -0.4],
    ['UNMATCHED', 5_880_000, 'OCTAP STARTER 12T HIGHLANDBEAN', null, null, -1.2],
    ['MATCHED', 1_490_000, 'OCTAPA7K2Q9 thanh toan', 'OCTAPA7K2Q9', 1, -2],
    ['MATCHED', 2_940_000, 'OCTAPF3M8X1', 'OCTAPF3M8X1', 3, -3.5],
    ['REFUNDED', 490_000, 'OCTAPZ9P4L2 chuyen nham', 'OCTAPZ9P4L2', 4, -6],
    ['IGNORED', 20_000, 'test chuyen khoan', null, null, -9],
    ['RECEIVED', 4_990_000, 'OCTAPQ1W7E5', 'OCTAPQ1W7E5', 2, -0.02],
  ] as const
).map(([status, amount, content, code, org, days], index) => ({
  id: `tr-${index + 1}`,
  source: index % 3 ? 'WEBHOOK' : 'RECONCILE',
  sepayId: 9_100_000 + index,
  sepayTransactionId: `FT2634${8_100 + index}`,
  gateway: index % 2 ? 'Vietcombank' : 'MBBank',
  accountNumber: '0071000123456',
  transferType: 'in',
  amountVnd: amount,
  code,
  content,
  referenceCode: `FT26${340_000 + index}`,
  transactionAt: iso(days * DAY),
  status,
  reason:
    status === 'IGNORED'
      ? 'A test transfer from our own account.'
      : status === 'REFUNDED'
        ? 'Paid twice by mistake.'
        : null,
  organizationId: org ? (LICENSES[org - 1]?.organizationId ?? null) : null,
  orderId: code ? `ord-${index + 1}` : null,
  overpaidVnd: 0,
  refundedVnd: status === 'REFUNDED' ? amount : 0,
  receivedAt: iso(days * DAY + 60_000),
  processedAt: status === 'RECEIVED' || status === 'UNMATCHED' ? null : iso(days * DAY + 120_000),
}));

async function serveCore(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith('/v1/platform/'),
    (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace('/v1/platform', '');
      if (path === '/license-plans') return route.fulfill({ json: PLANS });
      if (path === '/licenses') {
        const state = url.searchParams.get('state');
        const tier = url.searchParams.get('tier');
        const items = LICENSES.filter(
          (item) => (!state || item.state === state) && (!tier || item.license?.tier === tier),
        );
        return route.fulfill({ json: { items, total: items.length, limit: 50, offset: 0 } });
      }
      if (path === '/payment-transfers') {
        const status = url.searchParams.get('status');
        const items = TRANSFERS.filter(
          (item) => !status || status === 'ALL' || item.status === status,
        );
        return route.fulfill({ json: { items, nextCursor: null } });
      }
      return route.fallback();
    },
  );
}

async function signInAdmin(page: Page) {
  const admin = {
    user: {
      id: 'admin-1',
      email: 'admin@octap.example',
      fullName: 'System Admin',
      avatarUrl: null,
      systemRole: 'SYSTEM_ADMIN',
    },
    organizations: [],
    expiresAt: iso(DAY),
  };
  await stubUnmockedCore(page);
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    let options;
    window.google = { accounts: { id: {
      initialize(value) { options = value; },
      renderButton(element) {
        const button = document.createElement('button'); button.textContent = 'Continue with Google';
        button.onclick = () => options.callback({ credential: 'header.' + btoa(JSON.stringify({ nonce: options.nonce })) + '.signature' });
        element.append(button);
      },
      disableAutoSelect() {},
    } } };`,
    }),
  );
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: admin }));
  await page.route('**/v1/console/me', (route) => route.fulfill({ json: admin }));
  await serveCore(page);
  await page.goto(ADMIN);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: 'Billing' }).first()).toBeVisible();
}

/**
 * A screenshot of the whole page. It scrolls inside the app's frame, not the window, so the
 * window is made tall enough for all of it first, and put back after.
 */
async function shot(page: Page, name: string) {
  const size = page.viewportSize() ?? { width: 1920, height: 1080 };
  const extra = await page.evaluate(() => {
    const frames = [...document.querySelectorAll<HTMLElement>('.overflow-y-auto')];
    return Math.max(0, ...frames.map((el) => el.scrollHeight - el.clientHeight));
  });
  await page.setViewportSize({ width: size.width, height: size.height + extra });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  await page.setViewportSize(size);
}

test('billing: licenses, transfers and plans', async ({ page }) => {
  await signInAdmin(page);
  await page.getByRole('link', { name: 'Billing' }).first().click();

  await expect(page.getByText('Highland Bean').first()).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, '01-licenses');

  await page.getByRole('tab', { name: /Transfers/ }).click();
  await expect(page.getByText('CK OCTAP GROWTH THANG 12').first()).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, '02-transfers');

  await page.getByRole('tab', { name: 'Plans' }).click();
  await expect(page.getByText('Enterprise').first()).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, '03-plans');
});

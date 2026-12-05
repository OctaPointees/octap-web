import { expect, test, type Page, type Route } from '@playwright/test';
import { stubUnmockedCore } from '../google-login/core';

/**
 * Screenshots of the System Admin's observability pages (OCT-345) with fake Core data, to check
 * the layout. Nothing here asserts behaviour beyond "the screen is there"; the files land in
 * test-results/observability-screens/.
 */

const OUT = 'test-results/observability-screens';
const ADMIN = 'http://localhost:5183';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

const ORGS = [
  { id: '0b6c1a52-0000-4000-8000-000000000001', name: 'Highland Bean', slug: 'highland-bean' },
  { id: '0b6c1a52-0000-4000-8000-000000000002', name: 'Northstar Market', slug: 'northstar' },
  { id: '0b6c1a52-0000-4000-8000-000000000003', name: 'Saigon Books', slug: 'saigon-books' },
  { id: '0b6c1a52-0000-4000-8000-000000000004', name: 'Lotus Spa', slug: 'lotus-spa' },
  { id: '0b6c1a52-0000-4000-8000-000000000005', name: 'Pho 24/7', slug: 'pho-24-7' },
  { id: '0b6c1a52-0000-4000-8000-000000000006', name: 'Mekong Bikes', slug: 'mekong-bikes' },
];
const [HIGHLAND, NORTHSTAR] = ORGS;
const statusOf = (i: number) => (i === 5 ? 'SUSPENDED' : i === 4 ? 'PENDING_APPROVAL' : 'ACTIVE');

/** A gentle wave, so the charts look like traffic rather than noise. */
const wave = (i: number, base: number, spread: number) =>
  Math.max(0, Math.round(base + spread * Math.sin(i / 2.3) + ((i * 37) % 11) * (spread / 20)));

const trend = (days: number, scale: number) =>
  Array.from({ length: days }, (_, i) => ({
    start: new Date(Date.UTC(2026, 10, 5) + i * DAY).toISOString(),
    earned: wave(i, 4200 * scale, 1500 * scale),
    redeemed: wave(i + 4, 1900 * scale, 900 * scale),
  }));

const platformSummary = {
  activeOrganizations: 4,
  from: new Date(Date.UTC(2026, 10, 5)).toISOString(),
  to: new Date(Date.UTC(2026, 11, 5)).toISOString(),
  circulation: { earned: 128_450, redeemed: 54_210, reversed: 1_320, net: 72_920 },
  engagement: { activeMembers: 3_812, enrolledMembers: 9_640 },
  vouchers: { claimed: 2_104, redeemed: 1_377, expiredUnused: 212 },
  dailyTrend: trend(30, 1),
};

const organizationSummary = {
  ...platformSummary,
  circulation: { earned: 48_200, redeemed: 21_950, reversed: 3_110, net: 23_140 },
  engagement: { activeMembers: 1_240, enrolledMembers: 3_105 },
  vouchers: { claimed: 820, redeemed: 512, expiredUnused: 96 },
  dailyTrend: trend(30, 0.38),
};

const figures = ORGS.map((org, i) => ({
  organizationId: org.id,
  name: org.name,
  slug: org.slug,
  status: statusOf(i),
  earned: [48_200, 36_900, 24_100, 19_250, 0, 0][i],
  redeemed: [21_950, 14_200, 9_800, 8_260, 0, 0][i],
  activeMembers: [1_240, 1_090, 860, 622, 0, 0][i],
  enrolledMembers: [3_105, 2_870, 1_940, 1_480, 120, 125][i],
}));

const user = (id: string, label: string) => ({ type: 'USER', id, label });
const auditLog = [
  {
    action: 'platform.audit_log.read',
    actor: user('a-1', 'admin@octap.example'),
    target: { type: 'organization', id: HIGHLAND.id },
    changes: { view: 'audit-log', filters: { from: iso(-30 * DAY) } },
    at: -0.2 * HOUR,
  },
  {
    action: 'budget.topped_up',
    actor: { type: 'SYSTEM', id: null, label: null },
    target: { type: 'change_request', id: 'cr-6f1d2a9b7c4e' },
    changes: { amount: 500_000, budget: { from: 120_000, to: 620_000 } },
    at: -3 * HOUR,
  },
  {
    action: 'change_request.approved',
    actor: user('a-1', 'admin@octap.example'),
    target: { type: 'change_request', id: 'cr-6f1d2a9b7c4e' },
    changes: { type: 'BUDGET_TOP_UP', reason: 'Matches the signed order #1042' },
    at: -3.1 * HOUR,
  },
  {
    action: 'change_request.proposed',
    actor: user('u-2', 'linh.tran@highlandbean.vn'),
    target: { type: 'change_request', id: 'cr-6f1d2a9b7c4e' },
    changes: { type: 'BUDGET_TOP_UP', reason: 'Tet campaign' },
    at: -26 * HOUR,
  },
  {
    action: 'api_key.issued',
    actor: user('u-2', 'linh.tran@highlandbean.vn'),
    target: { type: 'api_key', id: 'key_8c2f' },
    changes: { name: 'POS production', environment: 'LIVE' },
    at: -2 * DAY,
  },
  {
    action: 'credits.earned',
    actor: { type: 'CREDENTIAL', id: 'cred-1', label: 'POS production' },
    target: { type: 'transaction', id: 'tx_92ab01f3c5d64e7f' },
    changes: null,
    at: -2.2 * DAY,
  },
  {
    action: 'member.blocked',
    actor: user('u-3', 'quoc.pham@highlandbean.vn'),
    target: { type: 'member', id: 'mem_7710' },
    changes: { status: { from: 'ACTIVE', to: 'BLOCKED' } },
    at: -4 * DAY,
  },
  {
    action: 'program.earn_rate.changed',
    actor: { type: 'SYSTEM', id: null, label: null },
    target: { type: 'change_request', id: 'cr-1b2c3d4e5f60' },
    changes: { earnRate: { from: '1 per 10,000₫', to: '1 per 8,000₫' } },
    at: -6 * DAY,
  },
  {
    action: 'webhook_endpoint.disabled',
    actor: user('u-2', 'linh.tran@highlandbean.vn'),
    target: { type: 'webhook_endpoint', id: 'we_33' },
    changes: null,
    at: -9 * DAY,
  },
  {
    action: 'staff.suspended',
    actor: user('u-2', 'linh.tran@highlandbean.vn'),
    target: { type: 'staff', id: 'st_12' },
    changes: { role: 'BUSINESS_DEVELOPER' },
    at: -12 * DAY,
  },
].map((entry, i) => ({
  id: `audit-${i}`,
  occurredAt: iso(entry.at),
  actor: entry.actor,
  action: entry.action,
  target: entry.target,
  requestId: null,
  changes: entry.changes,
}));

const KEYS = [
  { id: 'cred-1', name: 'POS production', keyPrefix: 'octp_live_8c2f' },
  { id: 'cred-2', name: 'Shopify sync', keyPrefix: 'octp_live_41aa' },
  { id: 'cred-3', name: 'Mobile app', keyPrefix: 'octp_live_9d03' },
  { id: 'cred-4', name: 'Kiosk', keyPrefix: 'octp_live_02be' },
];
const ROUTES = [
  { method: 'POST', route: '/v1/credits/earn', category: 'credits' },
  { method: 'POST', route: '/v1/credits/redeem', category: 'credits' },
  { method: 'GET', route: '/v1/members/:memberId', category: 'organizations' },
  { method: 'POST', route: '/v1/vouchers/:voucherId/claim', category: 'vouchers' },
  { method: 'GET', route: '/v1/vouchers', category: 'vouchers' },
];

function call(i: number, offsetMs: number) {
  const org = ORGS[i % 4];
  const key = KEYS[i % 4];
  const route = ROUTES[(i * 3) % ROUTES.length];
  const status = i % 13 === 5 ? 502 : i % 7 === 3 ? 422 : i % 11 === 4 ? 401 : 200;
  return {
    requestId: `req_${(9_000_000 + i * 7919).toString(36)}`,
    method: route.method,
    route: route.route,
    path: route.route.replace(':memberId', 'mem_7710').replace(':voucherId', 'vch_tet2027'),
    statusCode: status,
    latencyMs: status === 502 ? 3010 : 40 + ((i * 53) % 260),
    category: route.category,
    errorCode:
      status === 502
        ? 'UPSTREAM_UNAVAILABLE'
        : status === 422
          ? 'INSUFFICIENT_BALANCE'
          : status === 401
            ? 'INVALID_API_KEY'
            : null,
    errorMessage:
      status === 502
        ? 'The chain node did not answer in time.'
        : status === 422
          ? 'The member has fewer points than the redemption needs.'
          : status === 401
            ? 'The API key was revoked.'
            : null,
    credential: key,
    userAgent: 'octap-node/1.4.2',
    createdAt: iso(offsetMs),
    organizationId: org.id,
    organizationName: org.name,
  };
}

const calls = Array.from({ length: 50 }, (_, i) => call(i, -i * 7 * 60_000));
const stats = (requests: number, rate: number, p95: number) => ({
  requests,
  succeeded: Math.round(requests * (1 - rate)),
  clientErrors: Math.round(requests * rate * 0.8),
  serverErrors: Math.round(requests * rate * 0.2),
  errorRate: rate,
  latencyMs: { p50: Math.round(p95 / 3), p95, p99: p95 * 2 },
});

const requestSummary = {
  from: iso(-DAY),
  to: iso(0),
  totals: stats(48_212, 0.031, 240),
  byOrganization: ORGS.slice(0, 4).map((org, i) => ({
    organizationId: org.id,
    organizationName: org.name,
    ...stats(
      [21_400, 14_900, 8_100, 3_812][i],
      [0.012, 0.018, 0.087, 0.004][i],
      [180, 210, 1_420, 95][i],
    ),
  })),
  byCredential: KEYS.map((credential, i) => ({
    credential,
    organizationId: ORGS[i].id,
    organizationName: ORGS[i].name,
    ...stats(
      [19_700, 13_200, 7_400, 2_900][i],
      [0.01, 0.02, 0.094, 0.003][i],
      [170, 220, 1_510, 90][i],
    ),
  })),
  byCategory: [],
  byRoute: [],
};

const timeseries = {
  from: iso(-DAY),
  to: iso(0),
  interval: '15m',
  buckets: Array.from({ length: 96 }, (_, i) => {
    const requests = wave(i, 500, 260);
    const serverErrors = i > 70 && i < 76 ? 40 : i % 17 === 0 ? 3 : 0;
    const clientErrors = Math.round(requests * 0.025);
    return {
      start: iso(-DAY + i * 15 * 60_000),
      requests,
      succeeded: requests - clientErrors - serverErrors,
      clientErrors,
      serverErrors,
      p95LatencyMs: 200,
    };
  }),
};

const errorGroups = [
  {
    method: 'POST',
    route: '/v1/credits/earn',
    statusCode: 502,
    errorCode: 'UPSTREAM_UNAVAILABLE',
    errorMessage: 'The chain node did not answer in time.',
    count: 212,
    org: ORGS[2],
  },
  {
    method: 'POST',
    route: '/v1/credits/redeem',
    statusCode: 422,
    errorCode: 'INSUFFICIENT_BALANCE',
    errorMessage: 'The member has fewer points than the redemption needs.',
    count: 164,
    org: ORGS[0],
  },
  {
    method: 'GET',
    route: '/v1/members/:memberId',
    statusCode: 401,
    errorCode: 'INVALID_API_KEY',
    errorMessage: 'The API key was revoked.',
    count: 58,
    org: ORGS[1],
  },
  {
    method: 'POST',
    route: '/v1/vouchers/:voucherId/claim',
    statusCode: 409,
    errorCode: 'VOUCHER_SOLD_OUT',
    errorMessage: 'No vouchers left in this batch.',
    count: 23,
    org: ORGS[3],
  },
].map(({ org, ...group }, i) => ({
  ...group,
  organizationId: org.id,
  organizationName: org.name,
  firstSeenAt: iso(-20 * HOUR),
  lastSeenAt: iso(-(i + 1) * 9 * 60_000),
  lastRequestId: calls[5].requestId,
}));

interface Options {
  /** Core answers 403 to the audit log, as for an account that lost its role. */
  forbidAudit?: boolean;
  /** Core fails the platform analytics. */
  failAnalytics?: boolean;
}

/** Serves every `/v1/platform/` read the pages make from the fake data above. */
async function serveCore(page: Page, options: Options = {}) {
  let tailCount = 0;
  await page.route(
    (url) => url.pathname.startsWith('/v1/platform/'),
    (route: Route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace('/v1/platform', '');
      const org = url.searchParams.get('organizationId');
      const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });

      if (path === '/organizations')
        return json({
          items: ORGS.map((o, i) => ({ ...o, status: statusOf(i), createdAt: iso(-90 * DAY) })),
          nextCursor: null,
        });
      if (path === '/notifications/summary')
        return json({ unread: 0, openItems: { total: 0 }, organizations: [] });
      if (path === '/organization-requests') return json([]);
      if (path.startsWith('/payment-transfers')) return json({ items: [], nextCursor: null });

      if (path === '/analytics/summary')
        return options.failAnalytics
          ? json({ message: 'Database unavailable' }, 503)
          : json(platformSummary);
      if (path === '/analytics/organizations')
        return json({
          ...platformSummary,
          items: figures,
          page: 1,
          limit: 50,
          total: figures.length,
        });
      if (/^\/organizations\/[^/]+\/analytics\/summary$/.test(path))
        return json(organizationSummary);
      if (/^\/organizations\/[^/]+\/audit-log$/.test(path))
        return options.forbidAudit
          ? json({ message: 'System Admin only' }, 403)
          : json({ items: auditLog, nextCursor: 'more' });

      const scoped = org ? calls.filter((c) => c.organizationId === org) : calls;
      if (path === '/request-logs')
        return json({ items: scoped, page: 1, limit: 50, total: org ? 1_204 : 48_212 });
      if (path === '/request-logs/summary')
        return json(
          org
            ? {
                ...requestSummary,
                totals: requestSummary.byOrganization.find((o) => o.organizationId === org),
                byOrganization: requestSummary.byOrganization.filter(
                  (o) => o.organizationId === org,
                ),
                byCredential: requestSummary.byCredential.filter((k) => k.organizationId === org),
              }
            : requestSummary,
        );
      if (path === '/request-logs/timeseries') return json(timeseries);
      if (path === '/request-logs/errors')
        return json(org ? errorGroups.filter((g) => g.organizationId === org) : errorGroups);
      if (path === '/request-logs/tail') {
        tailCount += 1;
        // The first call starts the tail; later ones bring a few new calls each.
        const items =
          tailCount === 1
            ? []
            : Array.from({ length: 4 }, (_, i) => call(tailCount * 4 + i, -(4 - i) * 700)).filter(
                (c) => !org || c.organizationId === org,
              );
        return json({ items, cursor: `c${tailCount}` });
      }
      const detail = /^\/request-logs\/([^/]+)$/.exec(path);
      if (detail) {
        const found = calls.find((c) => c.requestId === detail[1]) ?? calls[5];
        return json({
          ...found,
          errorBody: found.errorCode
            ? {
                error: { code: found.errorCode, message: found.errorMessage },
                requestId: found.requestId,
              }
            : null,
        });
      }
      return json({ message: 'Not mocked in this test' }, 404);
    },
  );
}

async function signInAdmin(page: Page, options: Options = {}) {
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
  await serveCore(page, options);
  await page.goto(ADMIN);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: 'Observability' }).first()).toBeVisible();
}

/** Moves inside the app: a full load would drop the session, which lives in memory. */
async function go(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

/** Opens a Select (a Base UI menu) by its label and picks an option by its text. */
async function pick(page: Page, label: string, option: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('menuitemradio', { name: option, exact: true }).click();
}

/**
 * A screenshot. `whole`: the page scrolls inside the app's frame, not the window, so the window is
 * made tall enough for all of it first, and put back after.
 */
async function shot(page: Page, name: string, whole = false) {
  const size = page.viewportSize() ?? { width: 1920, height: 1080 };
  if (whole) {
    const extra = await page.evaluate(() => {
      const frames = [...document.querySelectorAll<HTMLElement>('.overflow-y-auto')];
      return Math.max(0, ...frames.map((el) => el.scrollHeight - el.clientHeight));
    });
    await page.setViewportSize({ width: size.width, height: size.height + extra });
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: whole });
  if (whole) await page.setViewportSize(size);
}

test.describe('observability', () => {
  test('analytics, audit log and request log', async ({ page }) => {
    await signInAdmin(page);
    await page.getByRole('link', { name: 'Observability' }).first().click();
    await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible();
    await expect(page.getByRole('cell', { name: /Highland Bean/ })).toBeVisible();
    await page.waitForTimeout(1200);
    await shot(page, '01-analytics-platform', true);

    await page.getByRole('cell', { name: /Highland Bean/ }).click();
    await expect(page.getByRole('heading', { name: 'Analytics · Highland Bean' })).toBeVisible();
    await page.waitForTimeout(1200);
    await shot(page, '02-analytics-organization', true);

    await page.getByRole('tab', { name: 'Audit log' }).click();
    await expect(page.getByRole('heading', { name: 'Audit log · Highland Bean' })).toBeVisible();
    await expect(page.getByText('budget.topped_up').first()).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '03-audit-log', true);

    await page.getByRole('tab', { name: 'Request log' }).click();
    await expect(page.getByRole('heading', { name: 'Request log · Highland Bean' })).toBeVisible();
    await pick(page, 'Organization', 'Whole platform');
    await expect(page.getByRole('heading', { name: 'Request log', exact: true })).toBeVisible();
    await expect(page.getByText('Busiest organizations')).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, '04-request-log-platform', true);

    await page.getByRole('cell', { name: 'UPSTREAM_UNAVAILABLE' }).first().click();
    await expect(page.getByRole('heading', { name: 'Error body' })).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, '05-request-detail');
    await page.keyboard.press('Escape');

    await page.getByRole('cell', { name: 'Northstar Market' }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Request log · Northstar Market' }),
    ).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, '06-request-log-organization', true);

    await page.getByRole('button', { name: 'Live' }).click();
    await expect(page.getByText('Listening for new calls')).toBeVisible();
    await pick(page, 'Organization', 'Whole platform');
    await page.waitForTimeout(7500);
    await page.getByText('Listening for new calls').scrollIntoViewIfNeeded();
    await shot(page, '07-request-log-live');
  });

  test('empty, error and permission-denied states', async ({ page }) => {
    await signInAdmin(page, { forbidAudit: true, failAnalytics: true });
    await go(page, '/observability/audit-log');
    await expect(page.getByText('Choose an organization').first()).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '08-audit-log-choose-organization');

    await pick(page, 'Organization', NORTHSTAR.name);
    await expect(page.getByText("You don't have access to the audit log")).toBeVisible();
    await shot(page, '09-audit-log-permission-denied');

    await go(page, '/observability/analytics');
    await expect(page.getByText("Couldn't load platform analytics.")).toBeVisible({
      timeout: 15_000,
    });
    await shot(page, '10-analytics-error');
  });

  test('phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAdmin(page);
    await go(page, `/observability/analytics?organization=${HIGHLAND.id}`);
    await expect(page.getByRole('heading', { name: 'Analytics · Highland Bean' })).toBeVisible();
    await page.waitForTimeout(1200);
    await shot(page, '11-phone-analytics', true);

    await go(page, '/observability/requests');
    await expect(page.getByText('Grouped errors')).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, '12-phone-request-log', true);

    await go(page, `/observability/audit-log?organization=${HIGHLAND.id}`);
    await expect(page.getByText('budget.topped_up').first()).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '13-phone-audit-log', true);
  });
});

import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore, startOnMenu } from '../google-login/core';

/**
 * Screenshots of Plan & Billing (business) and Billing (admin) with fake data, to check the layout.
 * Nothing here asserts behaviour beyond "the screen is there"; the files land in
 * test-results/billing-screens/.
 */

const OUT = 'test-results/billing-screens';
const BUSINESS = 'http://localhost:5182';
const ADMIN = 'http://localhost:5183';
const ORG = 'org-1';
const DAY = 86_400_000;
const now = Date.now();
const iso = (offsetDays: number) => new Date(now + offsetDays * DAY).toISOString();

const limits = { transactionsMonthly: 10_000, members: 5_000, apiKeys: 10, teamMembers: null };

const plans = [
  {
    id: 'plan-trial',
    tier: 'TRIAL',
    name: 'Trial',
    monthlyPriceVnd: 0,
    termMonthsAllowed: [],
    durationDays: 14,
    entitlements: { features: ['webhooks'], limits: { ...limits, transactionsMonthly: 500 } },
    purchasable: false,
    active: true,
    createdAt: iso(-90),
    updatedAt: iso(-90),
  },
  {
    id: 'plan-starter',
    tier: 'STARTER',
    name: 'Starter',
    monthlyPriceVnd: 990_000,
    termMonthsAllowed: [3, 6, 12],
    durationDays: null,
    entitlements: {
      features: ['webhooks', 'voucher.batches'],
      limits: { transactionsMonthly: 2_000, members: 1_000, apiKeys: 3, teamMembers: 3 },
    },
    purchasable: true,
    active: true,
    createdAt: iso(-90),
    updatedAt: iso(-90),
  },
  {
    id: 'plan-growth',
    tier: 'GROWTH',
    name: 'Growth',
    monthlyPriceVnd: 2_990_000,
    termMonthsAllowed: [3, 6, 12],
    durationDays: null,
    entitlements: {
      features: ['webhooks', 'voucher.batches', 'voucher.approval', 'mcp', 'assistant'],
      limits,
    },
    purchasable: true,
    active: true,
    createdAt: iso(-90),
    updatedAt: iso(-10),
  },
  {
    id: 'plan-enterprise',
    tier: 'ENTERPRISE',
    name: 'Enterprise',
    monthlyPriceVnd: 9_900_000,
    termMonthsAllowed: [12],
    durationDays: null,
    entitlements: {
      features: ['webhooks', 'voucher.batches', 'voucher.approval', 'mcp', 'assistant', 'sandbox'],
      limits: { transactionsMonthly: null, members: null, apiKeys: null, teamMembers: null },
    },
    purchasable: true,
    active: true,
    createdAt: iso(-90),
    updatedAt: iso(-90),
  },
];

type License = Record<string, unknown>;

const growthLicense = (extra: License = {}): License => ({
  id: 'lic-1',
  organizationId: ORG,
  planId: 'plan-growth',
  tier: 'GROWTH',
  planName: 'Growth',
  entitlements: plans[2].entitlements,
  source: 'PURCHASE',
  startsAt: iso(-160),
  endsAt: iso(23),
  graceEndsAt: iso(30),
  state: 'ACTIVE',
  daysLeft: 23,
  ...extra,
});

const usage = {
  periodStart: iso(-7),
  periodEnd: iso(23),
  transactionsMonthly: 8_240,
  members: 1_240,
  apiKeys: 3,
  teamMembers: 4,
};

const order = (extra: Record<string, unknown> = {}) => ({
  id: 'order-1',
  organizationId: ORG,
  planId: 'plan-growth',
  tier: 'GROWTH',
  planName: 'Growth',
  termMonths: 6,
  amountVnd: 17_940_000,
  paymentCode: 'OCTAP12345678',
  state: 'PENDING',
  qrUrl: 'https://qr.sepay.vn/img?acc=0123456789&bank=VCB&amount=17940000&des=OCTAP12345678',
  bankAccount: '0123456789',
  bankCode: 'VCB',
  expiresAt: iso(0.9),
  paidAt: null,
  createdAt: iso(-0.1),
  ...extra,
});

const pastOrders = [
  order({
    id: 'order-0',
    planId: 'plan-starter',
    tier: 'STARTER',
    planName: 'Starter',
    termMonths: 3,
    amountVnd: 2_970_000,
    paymentCode: 'OCTAP87654321',
    state: 'CANCELED',
    createdAt: iso(-170),
  }),
  order({
    id: 'order-p',
    termMonths: 6,
    paymentCode: 'OCTAP55554444',
    state: 'PAID',
    paidAt: iso(-160),
    createdAt: iso(-161),
  }),
];

/** A QR stand-in: SePay's image service is not reached from tests. */
const QR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges">${Array.from(
  { length: 29 * 29 },
  (_, i) => {
    const x = i % 29;
    const y = Math.floor(i / 29);
    const finder = (a: number, b: number) =>
      x >= a &&
      x < a + 7 &&
      y >= b &&
      y < b + 7 &&
      !(
        x > a &&
        x < a + 6 &&
        y > b &&
        y < b + 6 &&
        !(x > a + 1 && x < a + 5 && y > b + 1 && y < b + 5)
      );
    const on = finder(0, 0) || finder(22, 0) || finder(0, 22) || (x * 7 + y * 13 + x * y) % 3 === 0;
    return on ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '';
  },
).join('')}</svg>`;

/** The fake Google button the existing sign-in tests use. */
async function fakeGoogle(page: Page) {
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
  await page.route('https://qr.sepay.vn/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: QR_SVG }),
  );
}

interface BusinessState {
  persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER';
  license: License | null;
  orders: Array<ReturnType<typeof order>>;
  /** What the pending order reads as, to show paid or expired. */
  orderState?: 'PENDING' | 'PAID' | 'EXPIRED';
}

async function signInBusiness(page: Page, state: BusinessState) {
  const identity = {
    user: {
      id: 'u1',
      email: 'owner@example.com',
      fullName: 'Lan Nguyen',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [
      { organizationId: ORG, name: 'Highland Bean', slug: 'coffee', persona: state.persona },
    ],
    expiresAt: iso(1),
  };
  await stubUnmockedCore(page);
  await startOnMenu(page, 'business');
  await page.addInitScript(() => localStorage.removeItem('octap.licenseBanner.dismissed'));
  await fakeGoogle(page);
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: identity }));
  await page.route('**/v1/console/me', (route) => route.fulfill({ json: identity }));
  await page.route('**/v1/console/organization-requests', (route) => route.fulfill({ json: [] }));
  await page.route(`**/v1/console/organizations/${ORG}`, (route) =>
    route.fulfill({
      json: {
        id: ORG,
        name: 'Highland Bean',
        slug: 'coffee',
        status: 'ACTIVE',
        persona: state.persona,
        program: null,
        legalName: null,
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
  await page.route(`**/v1/console/organizations/${ORG}/license`, (route) =>
    route.fulfill({
      json: { organizationId: ORG, license: state.license, usage: state.license ? usage : null },
    }),
  );
  await page.route('**/v1/console/license-plans', (route) =>
    route.fulfill({ json: plans.filter((p) => p.purchasable && p.active) }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/license/orders`, (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as { planId: string; termMonths: number };
      const plan = plans.find((p) => p.id === body.planId) ?? plans[2];
      return route.fulfill({
        status: 201,
        json: order({
          id: 'order-new',
          planId: plan.id,
          tier: plan.tier,
          planName: plan.name,
          termMonths: body.termMonths,
          amountVnd: plan.monthlyPriceVnd * body.termMonths,
          expiresAt: iso(1),
        }),
      });
    }
    return route.fulfill({ json: state.orders });
  });
  await page.route(`**/v1/console/organizations/${ORG}/license/orders/*`, (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop();
    const found = state.orders.find((o) => o.id === id) ?? order({ id });
    const read =
      state.orderState === 'PAID'
        ? { ...found, state: 'PAID', paidAt: iso(0) }
        : state.orderState === 'EXPIRED'
          ? { ...found, state: 'EXPIRED', expiresAt: iso(-0.1) }
          : found;
    return route.fulfill({ json: read });
  });
  for (const path of ['staff', 'invitations', 'webhooks/endpoints', 'webhooks/deliveries'])
    await page.route(`**/v1/console/organizations/${ORG}/${path}*`, (route) =>
      route.fulfill({ json: [] }),
    );

  await page.goto(BUSINESS);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page).toHaveURL(/\/organizations\/coffee/);
}

/** Moves inside the app: a full load would drop the session, which lives in memory. */
async function go(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

async function openBilling(page: Page) {
  await go(page, '/organizations/coffee/billing');
  await expect(page.getByRole('heading', { name: 'Plan & Billing' })).toBeVisible();
  // Let the cards reveal and the meters fill.
  await page.waitForTimeout(800);
}

const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: `${OUT}/${name}.png`, fullPage });

test.describe('business', () => {
  test('owner: license, usage, payment waiting, history', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense(),
      orders: [order(), ...pastOrders],
    });
    await openBilling(page);
    await shot(page, '01-business-owner-billing');
    await shot(page, '01b-business-owner-billing-full', true);
  });

  test('owner: checkout steps', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense(),
      orders: pastOrders,
    });
    await openBilling(page);
    await page.getByRole('button', { name: 'Change plan' }).click();
    await expect(page).toHaveURL(/\/billing\/checkout$/);
    await expect(page.getByRole('heading', { name: 'Renew or change plan' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Starter/ })).toBeVisible();
    await page.waitForTimeout(600);
    await page.getByRole('radio', { name: /Starter/ }).click();
    await page.waitForTimeout(400);
    await shot(page, '02-checkout-plan');
    await page.getByRole('button', { name: /Continue to Term/ }).click();
    await page.getByRole('radio', { name: /6 months/ }).click();
    await page.waitForTimeout(400);
    await shot(page, '03-checkout-term');
    await page.getByRole('button', { name: /Continue to Review/ }).click();
    await shot(page, '04-checkout-review-downgrade');
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('radio', { name: /Enterprise/ }).click();
    await page.getByRole('button', { name: /Continue to Term/ }).click();
    await page.getByRole('radio', { name: /12 months/ }).click();
    await page.waitForTimeout(400);
    await shot(page, '04b-checkout-term-enterprise');
    await page.getByRole('button', { name: /Continue to Review/ }).click();
    await shot(page, '05-checkout-review-upgrade');
    await page.getByRole('button', { name: 'Create payment' }).click();
    await expect(page.getByText('OCTAP12345678').first()).toBeVisible();
    await expect(page).toHaveURL(/\/billing\/checkout\?order=/);
    await page.waitForTimeout(400);
    await shot(page, '06-checkout-pay-qr');
    await page.getByRole('link', { name: 'Back to Plan & Billing' }).last().click();
    await expect(page.getByRole('heading', { name: 'Plan & Billing' })).toBeVisible();
  });

  test('owner: payment received', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense(),
      orders: [order(), ...pastOrders],
      orderState: 'PAID',
    });
    await openBilling(page);
    await page.getByRole('button', { name: 'Show QR code' }).click();
    await expect(page.getByText('Payment received')).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '07-checkout-paid');
  });

  test('owner: payment expired', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense(),
      orders: [order(), ...pastOrders],
      orderState: 'EXPIRED',
    });
    await openBilling(page);
    await page.getByRole('button', { name: 'Show QR code' }).click();
    await expect(page.getByText('This payment expired')).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '08-checkout-expired');
  });

  test('developer: read-only', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_DEVELOPER',
      license: growthLicense({ daysLeft: 5, endsAt: iso(5), graceEndsAt: iso(12) }),
      orders: [],
    });
    await openBilling(page);
    await shot(page, '09-business-developer-billing');
  });

  test('owner: expired license', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense({
        planId: 'plan-starter',
        tier: 'STARTER',
        planName: 'Starter',
        entitlements: plans[1].entitlements,
        state: 'EXPIRED',
        endsAt: iso(-10),
        graceEndsAt: iso(-3),
        daysLeft: -10,
      }),
      orders: pastOrders,
    });
    await openBilling(page);
    await shot(page, '10-business-expired');
  });

  test('owner: webhooks not in the plan', async ({ page }) => {
    await signInBusiness(page, {
      persona: 'BUSINESS_OWNER',
      license: growthLicense({
        entitlements: { features: ['assistant'], limits },
      }),
      orders: [],
    });
    await go(page, '/organizations/coffee/webhooks');
    await expect(page.getByRole('heading', { name: 'Webhooks' })).toBeVisible();
    await page.waitForTimeout(800);
    await page.getByText('Add endpoint').first().hover();
    await page.getByText("isn't in your plan").waitFor();
    await page.waitForTimeout(300);
    await shot(page, '11-webhooks-locked');
  });
});

/* ------------------------------------------------------------------------- Admin */

const licenseItems = [
  {
    name: 'Highland Bean',
    plan: 'Growth',
    tier: 'GROWTH',
    state: 'ACTIVE',
    days: 23,
    tx: 82,
    members: 24,
    refused: { transactions: 0, resources: 0 },
  },
  {
    name: 'Phúc Long Q1',
    plan: 'Starter',
    tier: 'STARTER',
    state: 'GRACE',
    days: -3,
    tx: 64,
    members: 100,
    refused: { transactions: 0, resources: 12 },
  },
  {
    name: 'Bánh Mì 37',
    plan: 'Starter',
    tier: 'STARTER',
    state: 'EXPIRED',
    days: -21,
    tx: 110,
    members: 40,
    refused: { transactions: 318, resources: 0 },
  },
  {
    name: 'Trà Sữa Mây',
    plan: 'Trial',
    tier: 'TRIAL',
    state: 'ACTIVE',
    days: 6,
    tx: 12,
    members: 8,
    refused: { transactions: 0, resources: 0 },
  },
  {
    name: 'Saigon Books',
    plan: 'Enterprise',
    tier: 'ENTERPRISE',
    state: 'ACTIVE',
    days: 301,
    tx: null,
    members: null,
    refused: { transactions: 0, resources: 0 },
  },
].map((o, i) => {
  const limit = (allowed: number | null, percent: number | null) => ({
    used: allowed === null ? 1234 : Math.floor(((percent ?? 0) * allowed) / 100),
    allowed,
    percent,
  });
  return {
    organizationId: `org-${i + 1}0000000`,
    organizationName: o.name,
    license: {
      id: `lic-${i}`,
      planId: `plan-${o.tier.toLowerCase()}`,
      tier: o.tier,
      planName: o.plan,
      source: o.tier === 'TRIAL' ? 'TRIAL' : 'PURCHASE',
      startsAt: iso(o.days - 90),
      endsAt: iso(o.days),
      graceEndsAt: iso(o.days + 7),
      daysLeft: o.days,
    },
    state: o.state,
    periodStart: iso(-10),
    periodEnd: iso(20),
    usage: {
      transactionsMonthly: limit(o.tx === null ? null : 2000, o.tx),
      members: limit(o.members === null ? null : 1000, o.members),
      apiKeys: limit(o.tx === null ? null : 3, o.tx === null ? null : 33),
      teamMembers: limit(null, null),
    },
    usagePercent: o.tx === null ? null : Math.max(o.tx, o.members ?? 0),
    refusedThisMonth: o.refused,
  };
});

const transfers = [
  {
    id: 't-1',
    source: 'WEBHOOK',
    sepayId: 9001,
    sepayTransactionId: null,
    gateway: 'Vietcombank',
    accountNumber: '0123456789',
    transferType: 'in',
    amountVnd: 2_000_000,
    code: null,
    content: 'CK OCTAP1234567 thanh toan',
    referenceCode: 'FT26337ABCD',
    transactionAt: iso(-0.2),
    status: 'UNMATCHED',
    reason: 'UNKNOWN_CODE',
    organizationId: null,
    orderId: null,
    overpaidVnd: 0,
    refundedVnd: 0,
    receivedAt: iso(-0.2),
    processedAt: iso(-0.2),
  },
  {
    id: 't-2',
    source: 'WEBHOOK',
    sepayId: 9002,
    sepayTransactionId: null,
    gateway: 'Vietcombank',
    accountNumber: '0123456789',
    transferType: 'in',
    amountVnd: 1_500_000,
    code: 'OCTAP87654321',
    content: 'OCTAP87654321',
    referenceCode: 'FT26336WXYZ',
    transactionAt: iso(-0.8),
    status: 'UNMATCHED',
    reason: 'UNDERPAID',
    organizationId: 'org-20000000',
    orderId: 'order-77',
    overpaidVnd: 0,
    refundedVnd: 0,
    receivedAt: iso(-0.8),
    processedAt: iso(-0.8),
  },
  {
    id: 't-3',
    source: 'RECONCILE',
    sepayId: null,
    sepayTransactionId: 'a1b2c3',
    gateway: 'Vietcombank',
    accountNumber: '0123456789',
    transferType: 'in',
    amountVnd: 17_940_000,
    code: 'OCTAP55554444',
    content: 'OCTAP55554444',
    referenceCode: 'FT26330QWER',
    transactionAt: iso(-3),
    status: 'UNMATCHED',
    reason: 'ORDER_EXPIRED',
    organizationId: 'org-10000000',
    orderId: 'order-12',
    overpaidVnd: 0,
    refundedVnd: 0,
    receivedAt: iso(-2),
    processedAt: iso(-2),
  },
];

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
    expiresAt: iso(1),
  };
  await stubUnmockedCore(page);
  await fakeGoogle(page);
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: admin }));
  await page.route('**/v1/console/me', (route) => route.fulfill({ json: admin }));
  await page.route('**/v1/platform/organization-requests', (route) => route.fulfill({ json: [] }));
  await page.route('**/v1/platform/notifications/summary', (route) =>
    route.fulfill({ json: { unread: 0, openItems: { total: 0 }, organizations: [] } }),
  );
  await page.route('**/v1/platform/license-plans', (route) => route.fulfill({ json: plans }));
  await page.route('**/v1/platform/licenses*', (route) =>
    route.fulfill({
      json: { items: licenseItems, total: licenseItems.length, limit: 50, offset: 0 },
    }),
  );
  await page.route('**/v1/platform/organizations/*/license', (route) =>
    route.fulfill({ json: { organizationId: ORG, license: growthLicense(), usage } }),
  );
  await page.route('**/v1/platform/organizations/*/license/history', (route) =>
    route.fulfill({
      json: {
        organizationId: ORG,
        licenses: [
          {
            ...growthLicense(),
            replacedByLicenseId: null,
            months: [
              {
                periodStart: iso(-7),
                periodEnd: iso(23),
                transactions: 8240,
                warned80At: iso(-1),
                warned100At: null,
                refused: { transactions: 0, resources: 0 },
                lastRefusedAt: null,
              },
              {
                periodStart: iso(-37),
                periodEnd: iso(-7),
                transactions: 10_800,
                warned80At: iso(-20),
                warned100At: iso(-12),
                refused: { transactions: 42, resources: 3 },
                lastRefusedAt: iso(-8),
              },
            ],
          },
          {
            ...growthLicense({
              id: 'lic-0',
              planId: 'plan-starter',
              tier: 'STARTER',
              planName: 'Starter',
              startsAt: iso(-250),
              endsAt: iso(-70),
              state: 'EXPIRED',
            }),
            replacedByLicenseId: 'lic-1',
            months: [],
          },
          {
            ...growthLicense({
              id: 'lic-t',
              planId: 'plan-trial',
              tier: 'TRIAL',
              planName: 'Trial',
              source: 'TRIAL',
              startsAt: iso(-264),
              endsAt: iso(-250),
              state: 'EXPIRED',
            }),
            replacedByLicenseId: null,
            months: [],
          },
        ],
      },
    }),
  );
  await page.route('**/v1/platform/payment-transfers?*', (route) =>
    route.fulfill({ json: { items: transfers, nextCursor: null } }),
  );
  await page.route('**/v1/platform/payment-transfers/t-*', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop();
    const transfer = transfers.find((t) => t.id === id) ?? transfers[0];
    return route.fulfill({
      json: {
        ...transfer,
        raw: {
          id: transfer.sepayId,
          gateway: transfer.gateway,
          transferAmount: transfer.amountVnd,
          content: transfer.content,
        },
        actions: [],
      },
    });
  });
  await page.goto(ADMIN);
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: 'Billing', exact: true })).toBeVisible();
}

test.describe('admin', () => {
  test('licenses, transfers and plans', async ({ page }) => {
    await signInAdmin(page);
    await page.getByRole('link', { name: 'Billing', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Licenses' })).toBeVisible();
    await page.waitForTimeout(600);
    await shot(page, '20-admin-licenses');

    await page.getByText('Highland Bean').click();
    await expect(page.getByRole('button', { name: 'Grant or renew' })).toBeVisible();
    await page.getByRole('button', { name: 'Show history' }).click();
    await page.getByText('Growth', { exact: true }).last().waitFor();
    await page.locator('details summary').first().click();
    await page.waitForTimeout(500);
    await shot(page, '21-admin-license-detail', true);
    await page.getByRole('button', { name: 'Grant or renew' }).click();
    await page.getByRole('dialog').getByRole('combobox').selectOption('plan-enterprise');
    await page.waitForTimeout(400);
    await shot(page, '22-admin-grant-dialog');
    await page.keyboard.press('Escape');

    await go(page, '/billing/transfers');
    await expect(page.getByRole('heading', { name: 'Transfers' })).toBeVisible();
    await page.waitForTimeout(600);
    await shot(page, '23-admin-transfers');
    await page.getByText('OCTAP87654321').first().click();
    await expect(page.getByRole('button', { name: 'Pay an order' })).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '24-admin-transfer-detail');
    await page.getByRole('button', { name: 'Pay an order' }).click();
    await page.waitForTimeout(400);
    await shot(page, '25-admin-transfer-pay');
    await page.keyboard.press('Escape');

    await go(page, '/billing/plans');
    await expect(page.getByRole('heading', { name: 'Plans' })).toBeVisible();
    await page.waitForTimeout(600);
    await shot(page, '26-admin-plans');
    await page.getByText('Growth', { exact: true }).first().click();
    await page.waitForTimeout(600);
    await shot(page, '27-admin-plan-form');
  });
});

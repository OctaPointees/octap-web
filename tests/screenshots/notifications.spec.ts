import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore, startOnMenu } from '../google-login/core';

/**
 * Screenshots of the notifications page and the bell (business) with fake data, to check the
 * layout. The files land in test-results/notification-screens/.
 */

const OUT = 'test-results/notification-screens';
const BUSINESS = 'http://localhost:5182';
const ORG = 'org-1';
const HOUR = 3_600_000;
const now = Date.now();
const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();

let sequence = 10;
const notification = (
  type: string,
  severity: 'ACTION' | 'WARNING' | 'INFO',
  hoursAgo: number,
  data: Record<string, unknown>,
  unread = false,
) => ({
  id: `n-${sequence}`,
  sequence: sequence--,
  type,
  severity,
  organizationId: ORG,
  count: 1,
  firstAt: ago(hoursAgo),
  lastAt: ago(hoursAgo),
  data,
  unread,
});

const items = [
  notification(
    'program.provision.failed',
    'WARNING',
    26,
    {
      outcome: 'UNKNOWN',
      reason:
        'Provisioning may have partially executed on chain. OctaP is reconciling it before a retry.',
    },
    true,
  ),
  notification('organization.change_request.decided', 'INFO', 27, {
    requestType: 'PROVISION_PROGRAM',
    outcome: 'APPROVED',
  }),
  notification('license.expiry_notice', 'INFO', 50, {
    stage: 'NOTICE',
    planName: 'Growth',
    daysLeft: 23,
    endsAt: new Date(now + 23 * 24 * HOUR).toISOString(),
  }),
  notification('voucher.activated', 'INFO', 120, { voucherId: 'v1', title: 'Holiday drink' }),
  notification('credits.earn.failed', 'WARNING', 200, {
    failureCode: 'BUDGET_EXHAUSTED',
    estimatedPoints: 120,
  }),
  notification('platform.announcement', 'INFO', 300, {
    title: 'Scheduled maintenance on 12 Dec',
    body: 'OctaP will be read-only from 01:00 to 02:00 (UTC+7).',
    link: null,
  }),
];

const openItems = [
  {
    kind: 'voucherApproval',
    id: 'ar-1',
    organizationId: ORG,
    createdAt: ago(5),
    voucherId: 'v2',
    voucherCode: 'TET25',
    voucherTitle: 'Tet 2026 double points',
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
    expiresAt: ago(-24),
  };
  await stubUnmockedCore(page);
  await startOnMenu(page, 'business');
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
        persona: 'BUSINESS_OWNER',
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
  await page.route(`**/v1/console/organizations/${ORG}/notifications/summary`, (route) =>
    route.fulfill({
      json: {
        unread: 1,
        lastReadSequence: 0,
        openItems: { total: openItems.length, byKind: { voucherApproval: 1 } },
      },
    }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/notifications/open-items`, (route) =>
    route.fulfill({ json: { items: openItems } }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/notifications/read`, (route) =>
    route.fulfill({ json: { lastReadSequence: 10 } }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/notifications?**`, (route) =>
    route.fulfill({ json: { items, nextBeforeSequence: null, hasEarlier: false } }),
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

const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

test.use({ viewport: { width: 1920, height: 1080 } });

test('notifications page', async ({ page }) => {
  await signIn(page);
  await go(page, '/organizations/coffee/notifications');
  await expect(page.getByRole('heading', { name: 'Notifications', level: 1 })).toBeVisible();
  await expect(page.getByText('Program set-up failed')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '01-page-inbox');

  await page.getByRole('button', { name: /Warnings/ }).click();
  await page.getByRole('button', { name: /Credits/ }).click();
  await page.waitForTimeout(300);
  await shot(page, '02-page-warnings');

  await page.getByRole('tab', { name: /Needs action/ }).click();
  await page.waitForTimeout(300);
  await shot(page, '03-page-needs-action');
});

test('bell popover', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(page.getByText('View all notifications')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '04-bell-all');

  await page.getByRole('tab', { name: /Needs action/ }).click();
  await page.waitForTimeout(300);
  await shot(page, '05-bell-needs-action');
});

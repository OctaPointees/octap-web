import { expect, test, type Page } from '@playwright/test';
import { mockMe, startOnMenu, stubUnmockedCore } from './core';

/**
 * #19: the founder asks OctaP to close the organization from Settings, with the slug typed; the
 * request waits for review, then the whole team sees the closing date until the founder cancels.
 * Another Owner sees where it stands but can't ask.
 */

const ORG = 'org-1';
const CLOSES_AT = '2027-01-13T09:00:00.000Z';

interface Core {
  state: 'NONE' | 'PENDING' | 'SCHEDULED';
  requests: Record<string, unknown>[];
  cancels: number;
}

const impact = {
  name: 'Coffee shop',
  status: 'ACTIVE',
  organizationId: ORG,
  customers: { total: 1240, activeLast30Days: 310 },
  points: { held: 56_000, valueVnd: 5_600_000 },
  vouchers: { live: 3, heldUnused: 41 },
  campaigns: { active: 1 },
  money: { openLicenseOrders: 0, openLicenseOrdersVnd: 0, licenseEndsAt: null },
  integrations: { activeApiKeys: 2, activeWebhookEndpoints: 1 },
};

async function open(page: Page, core: Core, founder: boolean) {
  const identity = () => ({
    user: {
      id: 'u1',
      email: 'founder@example.com',
      fullName: 'Founder',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [
      {
        organizationId: ORG,
        name: 'Coffee shop',
        slug: 'coffee',
        persona: 'BUSINESS_OWNER',
        ...(core.state === 'SCHEDULED' ? { scheduledClosure: { closesAt: CLOSES_AT } } : {}),
      },
    ],
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  });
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
      prompt() {},
    } } };`,
    }),
  );
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: identity() }));
  await mockMe(page, identity);
  await page.route('**/notifications/summary', (route) =>
    route.fulfill({ json: { unread: 0, openItems: { total: 0, byKind: {} } } }),
  );
  const base = `**/v1/console/organizations/${ORG}`;
  await page.route(base, (route) =>
    route.fulfill({
      json: {
        id: ORG,
        name: 'Coffee shop',
        slug: 'coffee',
        status: 'ACTIVE',
        persona: 'BUSINESS_OWNER',
        organizationType: null,
        legalName: null,
        taxId: null,
        representativeName: null,
        nationalIdLast4: null,
        voucherApprovalRequired: false,
      },
    }),
  );
  await page.route(`${base}/license`, (route) =>
    route.fulfill({ json: { organizationId: ORG, usage: null, license: null } }),
  );
  const view = () => ({
    state: core.state,
    changeRequestId: core.state === 'NONE' ? null : 'cr-1',
    requestedAt: core.state === 'NONE' ? null : '2026-12-14T08:00:00.000Z',
    closesAt: core.state === 'SCHEDULED' ? CLOSES_AT : null,
    canRequest: founder,
    noticeDays: 30,
    impact,
  });
  await page.route(`${base}/closure`, (route) => route.fulfill({ json: view() }));
  await page.route(`${base}/closure/cancel`, (route) => {
    core.cancels += 1;
    core.state = 'NONE';
    return route.fulfill({ status: 201, json: view() });
  });
  await page.route(`${base}/change-requests`, (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    core.requests.push(route.request().postDataJSON());
    core.state = 'PENDING';
    return route.fulfill({
      status: 201,
      json: { id: 'cr-1', requestType: 'DEACTIVATE', status: 'PENDING' },
    });
  });

  await startOnMenu(page, 'business');
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Close organization', level: 2 })).toBeVisible();
}

test('the founder asks with the slug typed, then cancels once OctaP set a date', async ({
  page,
}) => {
  const core: Core = { state: 'NONE', requests: [], cancels: 0 };
  await open(page, core, true);

  // What closing would end, before anything is sent.
  await expect(page.getByText('1.240', { exact: true })).toBeVisible();
  await expect(page.getByText('310 active in the last 30 days')).toBeVisible();
  await expect(page.getByText('2 keys · 1 webhooks')).toBeVisible();

  await page.getByRole('button', { name: 'Ask to close…' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Close Coffee shop?' });
  const confirm = dialog.getByRole('button', { name: 'Ask to close' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox', { name: 'Why are you closing?' }).fill('The shop is closing');
  await dialog.getByRole('textbox', { name: /to confirm/ }).fill('coffe');
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox', { name: /to confirm/ }).fill('coffee');
  await confirm.click();

  await expect(page.getByText('Sent to OctaP for review')).toBeVisible();
  expect(core.requests).toEqual([
    {
      requestType: 'DEACTIVATE',
      payload: {},
      reason: 'The shop is closing',
      confirmation: 'coffee',
    },
  ]);
  await expect(page.getByText(/is waiting for OctaP's review/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Withdraw request' })).toBeVisible();

  // OctaP approves: every page shows the date, and the founder can still cancel.
  // The fake sign-in keeps no session, so the reload signs in again.
  core.state = 'SCHEDULED';
  await page.reload();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'This organization closes on' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel closing' }).click();
  await expect(page.getByText('Closing cancelled')).toBeVisible();
  expect(core.cancels).toBe(1);
  await expect(page.getByRole('button', { name: 'Ask to close…' })).toBeVisible();
  await expect(
    page.getByRole('alert').filter({ hasText: 'This organization closes on' }),
  ).toHaveCount(0);
});

test('another Owner sees the date and what it ends, but only the founder asks', async ({
  page,
}) => {
  const core: Core = { state: 'SCHEDULED', requests: [], cancels: 0 };
  await open(page, core, false);
  await expect(
    page.getByText('Only the Owner who created the organization can ask to close it.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask to close…' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancel closing' })).toHaveCount(0);
  await expect(
    page.getByRole('alert').filter({ hasText: 'This organization closes on' }),
  ).toBeVisible();
});

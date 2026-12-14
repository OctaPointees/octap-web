import { expect, test, type Page } from '@playwright/test';
import { mockMe, SESSION_COOKIE } from './core';

/**
 * A campaign's page against a stand-in for Core: the Owner edits an approved campaign (its start
 * and boost stay; its end and auto-apply change), adds existing vouchers, one moving from another
 * campaign, and takes one out. Each sends Core only what changed.
 */

const ORG = 'org-1';
const CAMPAIGN = 'campaign-1';
const OTHER = 'campaign-2';

const voucher = (id: string, code: string, campaignId: string | null, status = 'DRAFT') => ({
  id,
  organizationId: ORG,
  code,
  title: `Reward ${code}`,
  description: null,
  pointsCost: 100,
  discountType: 'PERCENTAGE',
  discountValue: '20',
  terms: null,
  publishStatus: 'DRAFT',
  suiTermsId: null,
  refundPolicy: null,
  totalSupply: null,
  perMemberLimit: null,
  claimedCount: 0,
  status,
  startsAt: null,
  expiresAt: '2027-12-31T16:59:59.000Z',
  validForDays: null,
  metadata: {},
  approval: null,
  batchId: null,
  campaignId,
  endedEarly: null,
  createdBy: { type: 'USER', id: 'u1' },
  activatedBy: null,
  activatedAt: null,
  createdAt: '2026-12-01T03:00:00.000Z',
  updatedAt: '2026-12-01T03:00:00.000Z',
});

const campaign = (overrides: Record<string, unknown> = {}) => ({
  id: CAMPAIGN,
  organizationId: ORG,
  name: 'Weekend 2x',
  description: null,
  status: 'ACTIVE',
  startsAt: new Date(Date.now() - 86_400_000).toISOString(),
  endsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  multiplierBps: 20_000,
  autoApply: false,
  earnBoostLive: true,
  createdByUserId: 'u1',
  approvedByUserId: 'u1',
  approvedAt: new Date(Date.now() - 86_400_000).toISOString(),
  createdAt: '2026-12-01T03:00:00.000Z',
  updatedAt: '2026-12-01T03:00:00.000Z',
  ...overrides,
});

async function signIn(page: Page) {
  const identity = {
    user: {
      id: 'u1',
      email: 'owner@example.com',
      fullName: 'Owner',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [
      { organizationId: ORG, name: 'Coffee shop', slug: 'coffee', persona: 'BUSINESS_OWNER' },
    ],
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  };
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
  await page.route('**/v1/**', (route) => route.fulfill({ json: [] }));
  await page.route('**/v1/console/auth/google', async (route) => {
    await page.context().addCookies([
      {
        name: SESSION_COOKIE,
        value: 'session-1',
        url: `${new URL(page.url()).origin}/v1/console`,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
    return route.fulfill({ json: identity });
  });
  await page.route('**/notifications/summary', (route) =>
    route.fulfill({ json: { unread: 0, openItems: { total: 0, byKind: {} } } }),
  );
  await mockMe(page, identity);
  await page.route(`**/v1/console/organizations/${ORG}`, (route) =>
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
        programStatus: 'ACTIVE',
      },
    }),
  );
}

test.use({ viewport: { width: 1440, height: 900 } });

test('the Owner edits an approved campaign, adds existing vouchers and takes one out', async ({
  page,
}) => {
  await signIn(page);
  const inCampaign = voucher('v-c', 'IN-HERE', CAMPAIGN);
  const loose = voucher('v-a', 'LOOSE', null);
  const elsewhere = voucher('v-b', 'SUMMER-1', OTHER);
  const archived = voucher('v-d', 'OLD', null, 'ARCHIVED');
  let current = campaign();
  let vouchers = [inCampaign];
  const sent: { method: string; path: string; body: unknown }[] = [];

  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) =>
    route.fulfill({ json: [inCampaign, loose, elsewhere, archived] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/analytics/campaigns**`, (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route(/\/campaigns\?includeArchived=/, (route) =>
    route.fulfill({ json: [current, campaign({ id: OTHER, name: 'Summer', autoApply: false })] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET')
      sent.push({ method: request.method(), path, body: request.postDataJSON() });
    if (request.method() === 'PATCH') {
      current = { ...current, ...request.postDataJSON(), updatedAt: new Date().toISOString() };
      return route.fulfill({ json: current });
    }
    if (path.endsWith('/vouchers/add')) vouchers = [loose, elsewhere, inCampaign];
    if (path.endsWith('/vouchers/remove')) vouchers = [loose, elsewhere];
    return route.fulfill({
      json: { ...current, vouchers: vouchers.map((v) => ({ ...v, campaignId: CAMPAIGN })) },
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: /^Vouchers/ })).toBeVisible();
  await page.goto(`/organizations/coffee/campaigns/${CAMPAIGN}`);
  await expect(page.getByText('Applies only to earns that name this campaign.')).toBeVisible();

  // An approved campaign: only its end moves, and its boost is fixed.
  await page.getByRole('button', { name: 'Edit' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Edit campaign' });
  await expect(dialog.getByText(/keeps|start and boost, so those stay/)).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Points multiplier' })).toBeDisabled();
  await dialog.getByRole('checkbox', { name: /Apply to every earn/ }).check();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  expect(sent).toEqual([
    {
      method: 'PATCH',
      path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}`,
      body: { autoApply: true },
    },
  ]);
  await expect(
    page.getByText('Applies to every earn, also those that name no campaign.'),
  ).toBeVisible();

  // Adding: a voucher in no campaign, and one that moves from Summer; never the archived one.
  await page.getByRole('button', { name: 'Add existing' }).click();
  const picker = page.getByRole('dialog', { name: /Add vouchers to/ });
  await expect(picker.getByText('OLD')).toHaveCount(0);
  await expect(picker.getByText('IN-HERE')).toHaveCount(0);
  await expect(picker.getByText('In Summer')).toBeVisible();
  await picker.getByRole('checkbox').nth(0).check();
  await picker.getByRole('checkbox').nth(1).check();
  await expect(picker.getByText('1 of them leaves its campaign for this one.')).toBeVisible();
  await picker.getByRole('button', { name: 'Add 2 vouchers' }).click();
  await expect(picker).toBeHidden();
  expect(sent[1]).toEqual({
    method: 'POST',
    path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}/vouchers/add`,
    body: { voucherIds: ['v-a', 'v-b'] },
  });
  await expect(page.getByRole('listitem', { name: 'Reward SUMMER-1' })).toBeVisible();

  // Taking one out.
  await page.getByRole('button', { name: 'Take IN-HERE out of the campaign' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Take out' }).click();
  await expect.poll(() => sent.length).toBe(3);
  await expect(page.getByRole('listitem', { name: 'Reward IN-HERE' })).toHaveCount(0);
  expect(sent[2]).toEqual({
    method: 'POST',
    path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}/vouchers/remove`,
    body: { voucherIds: ['v-c'] },
  });
});

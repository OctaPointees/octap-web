import { expect, test, type Page } from '@playwright/test';
import { mockMe, SESSION_COOKIE } from './core';

/**
 * A campaign's page against a stand-in for Core: the Owner edits an approved campaign (its start
 * and boost stay; its name and end change) after the code from their email, adds existing
 * vouchers, one moving from another campaign, and takes one out. Each sends Core only what changed.
 * A closed campaign keeps its vouchers: none is offered from one, and its own can't be taken out.
 */

const ORG = 'org-1';
const CAMPAIGN = 'campaign-1';
const OTHER = 'campaign-2';
const CLOSED = 'campaign-3';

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
  const keptByClosed = voucher('v-e', 'WINTER-1', CLOSED, 'ACTIVE');
  let current = campaign();
  let vouchers = [inCampaign];
  let codeChecked = false;
  const sent: { method: string; path: string; body: unknown }[] = [];

  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) =>
    route.fulfill({ json: [inCampaign, loose, elsewhere, archived, keptByClosed] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/verification-code`, (route) =>
    route.fulfill({
      json: {
        sentTo: 'o***@example.com',
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
        resendAfter: new Date(Date.now() + 60_000).toISOString(),
      },
    }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/verification`, (route) => {
    codeChecked = true;
    return route.fulfill({
      json: { verifiedUntil: new Date(Date.now() + 600_000).toISOString() },
    });
  });
  await page.route(`**/v1/console/organizations/${ORG}/analytics/campaigns**`, (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route(/\/campaigns\?includeArchived=/, (route) =>
    route.fulfill({
      json: [
        current,
        campaign({ id: OTHER, name: 'Summer' }),
        campaign({ id: CLOSED, name: 'Winter', status: 'ENDED', earnBoostLive: false }),
      ],
    }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET')
      sent.push({ method: request.method(), path, body: request.postDataJSON() });
    if (request.method() === 'PATCH') {
      // As Core: an approved campaign's edit waits for the code from the Owner's email.
      if (!codeChecked)
        return route.fulfill({
          status: 403,
          json: {
            statusCode: 403,
            error: 'Forbidden',
            code: 'EMAIL_CODE_REQUIRED',
            message:
              'Editing an approved campaign needs a code from your sign-in email first. Nothing was changed.',
          },
        });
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
  await expect(
    page.getByText("Applies only to purchases your store sends with this campaign's ID.", {
      exact: false,
    }),
  ).toBeVisible();

  // An approved campaign: only its end moves, and its boost is fixed.
  await page.getByRole('button', { name: 'Edit' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Edit campaign' });
  await expect(dialog.getByText(/keeps|start and boost, so those stay/)).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Points multiplier' })).toBeDisabled();
  // A campaign never applies on its own: there is nothing to switch on.
  await expect(dialog.getByRole('checkbox', { name: /Apply to every earn/ })).toHaveCount(0);
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Weekend 3x');
  await dialog.getByRole('button', { name: 'Save' }).click();
  // Core asks for the code first; once it checks out, the same edit is sent again.
  const codeDialog = page.getByRole('dialog', { name: 'Enter the code from your email' });
  await expect(codeDialog).toBeVisible();
  await codeDialog.getByRole('textbox').fill('123456');
  await codeDialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(codeDialog).toBeHidden();
  await expect(dialog).toBeHidden();
  const edited = {
    method: 'PATCH',
    path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}`,
    body: { name: 'Weekend 3x' },
  };
  expect(sent.splice(0)).toEqual([edited, edited]);
  await expect(page.getByRole('heading', { name: 'Weekend 3x' })).toBeVisible();
  await expect(
    page.getByText("Applies only to purchases your store sends with this campaign's ID.", {
      exact: false,
    }),
  ).toBeVisible();

  // Adding: a voucher in no campaign, and one that moves from Summer; never the archived one.
  await page.getByRole('button', { name: 'Add existing' }).click();
  const picker = page.getByRole('dialog', { name: /Add vouchers to/ });
  await expect(picker.getByText('OLD')).toHaveCount(0);
  await expect(picker.getByText('IN-HERE')).toHaveCount(0);
  // Winter has ended and keeps its vouchers.
  await expect(picker.getByText('WINTER-1')).toHaveCount(0);
  await expect(picker.getByText('In Summer')).toBeVisible();
  await picker.getByRole('checkbox').nth(0).check();
  await picker.getByRole('checkbox').nth(1).check();
  await expect(picker.getByText('1 of them leaves its campaign for this one.')).toBeVisible();
  await picker.getByRole('button', { name: 'Add 2 vouchers' }).click();
  await expect(picker).toBeHidden();
  expect(sent[0]).toEqual({
    method: 'POST',
    path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}/vouchers/add`,
    body: { voucherIds: ['v-a', 'v-b'] },
  });
  await expect(page.getByRole('listitem', { name: 'Reward SUMMER-1' })).toBeVisible();

  // Taking one out.
  await page.getByRole('button', { name: 'Take IN-HERE out of the campaign' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Take out' }).click();
  await expect.poll(() => sent.length).toBe(2);
  await expect(page.getByRole('listitem', { name: 'Reward IN-HERE' })).toHaveCount(0);
  expect(sent[1]).toEqual({
    method: 'POST',
    path: `/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}/vouchers/remove`,
    body: { voucherIds: ['v-c'] },
  });
});

test('a closed campaign keeps its vouchers: no Take out, no Add existing', async ({ page }) => {
  await signIn(page);
  const ended = campaign({ status: 'ENDED', earnBoostLive: false });
  const kept = voucher('v-c', 'IN-HERE', CAMPAIGN, 'ACTIVE');
  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) =>
    route.fulfill({ json: [kept] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/analytics/campaigns**`, (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route(/\/campaigns\?includeArchived=/, (route) => route.fulfill({ json: [ended] }));
  await page.route(`**/v1/console/organizations/${ORG}/campaigns/${CAMPAIGN}**`, (route) =>
    route.fulfill({ json: { ...ended, vouchers: [kept] } }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: /^Vouchers/ })).toBeVisible();
  await page.goto(`/organizations/coffee/campaigns/${CAMPAIGN}`);
  await expect(page.getByRole('listitem', { name: 'Reward IN-HERE' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take IN-HERE out of the campaign' })).toHaveCount(
    0,
  );
  await expect(page.getByRole('button', { name: 'Add existing' })).toHaveCount(0);
});

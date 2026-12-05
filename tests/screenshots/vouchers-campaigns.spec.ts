import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore, startOnMenu, type Focus } from '../google-login/core';

/**
 * Screenshots of the Vouchers page's campaign filter and default view, and the Campaigns pages,
 * with fake Core data. The files land in test-results/vouchers-campaigns-screens/.
 */

const OUT = 'test-results/vouchers-campaigns-screens';
const BUSINESS = 'http://localhost:5182';
const ORG = 'org-1';
const DAY = 86_400_000;
const at = (ms: number) => new Date(ms).toISOString();
const now = Date.now();

const campaign = (
  id: string,
  name: string,
  status: string,
  start: number,
  end: number,
  boost: number | null,
) => ({
  id,
  organizationId: ORG,
  name,
  description: null,
  status,
  startsAt: at(now + start * DAY),
  endsAt: at(now + end * DAY),
  multiplierBps: boost,
  earnBoostLive: status === 'ACTIVE' && boost !== null,
  createdByUserId: 'u1',
  approvedByUserId: null,
  approvedAt: null,
  createdAt: at(now - 20 * DAY),
  updatedAt: at(now - 2 * DAY),
});

const campaigns = [
  campaign('cmp-tet', 'Tet week', 'ACTIVE', -3, 4, 20_000),
  campaign('cmp-summer', 'Summer drinks', 'DRAFT', 10, 40, null),
  campaign('cmp-launch', 'Store launch', 'ENDED', -60, -30, 15_000),
];

const voucher = (
  id: string,
  title: string,
  points: number,
  claimed: number,
  status: string,
  campaignId: string | null,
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
  totalSupply: 200,
  perMemberLimit: null,
  claimedCount: claimed,
  status,
  startsAt: null,
  expiresAt: at(now + 30 * DAY),
  validForDays: null,
  metadata: null,
  campaignId,
  createdAt: at(now - 10 * DAY),
  updatedAt: at(now - DAY),
});

// Core keeps a percent off in `discountType` and `discountValue`, not in `terms`.
const percent = { discountType: 'PERCENTAGE', discountValue: 20 };

const vouchers = [
  voucher('tet-latte', 'Free latte for Tet', 400, 86, 'ACTIVE', 'cmp-tet', {
    kind: 'FREE_ITEM',
    item: 'Latte',
  }),
  {
    ...voucher('tet-20', '20% off any drink', 300, 142, 'ACTIVE', 'cmp-tet', {
      kind: 'PERCENT_OFF',
    }),
    ...percent,
  },
  voucher('tet-b1g1', 'Buy 1 get 1 milk tea', 650, 0, 'DRAFT', 'cmp-tet', {
    kind: 'BUY_X_GET_Y',
    buyQuantity: 1,
    getQuantity: 1,
    item: 'Milk tea',
  }),
  voucher('summer-ice', 'Free iced tea', 250, 0, 'DRAFT', 'cmp-summer', {
    kind: 'FREE_ITEM',
    item: 'Iced tea',
  }),
  voucher('launch-cake', 'Free cake slice', 500, 61, 'PAUSED', 'cmp-launch', {
    kind: 'FREE_ITEM',
    item: 'Cake slice',
  }),
  voucher('welcome', 'Welcome drink', 100, 130, 'ACTIVE', null, {
    kind: 'FREE_ITEM',
    item: 'Any drink',
  }),
  voucher('delivery', 'Free delivery', 200, 34, 'ACTIVE', null, { kind: 'FREE_SHIPPING' }),
];

async function signIn(page: Page, focus: Focus) {
  const persona = 'BUSINESS_OWNER';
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
  await stubUnmockedCore(page);
  await startOnMenu(page, focus);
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
        persona,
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
  await page.route(`**/v1/console/organizations/${ORG}/staff*`, (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/voucher-batches*`, (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/vouchers*`, (route) =>
    route.fulfill({ json: vouchers }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/campaigns**`, (route) => {
    const id = new URL(route.request().url()).pathname.split('/campaigns/')[1];
    if (!id) return route.fulfill({ json: campaigns });
    const found = campaigns.find((item) => item.id === id)!;
    return route.fulfill({
      json: { ...found, vouchers: vouchers.filter((v) => v.campaignId === id) },
    });
  });
  await page.route(`**/v1/console/organizations/${ORG}/analytics/campaigns*`, (route) => {
    const url = new URL(route.request().url());
    const figures = { 'cmp-tet': [312, 9_840, 228, 141], 'cmp-launch': [95, 2_310, 61, 58] };
    return route.fulfill({
      json: {
        from: url.searchParams.get('from'),
        to: url.searchParams.get('to'),
        items: campaigns.map((item) => {
          const [boostedEarns, boostedPoints, vouchersClaimed, vouchersRedeemed] = figures[
            item.id as keyof typeof figures
          ] ?? [0, 0, 0, 0];
          return {
            campaignId: item.id,
            name: item.name,
            status: item.status,
            startsAt: item.startsAt,
            endsAt: item.endsAt,
            boostedEarns,
            boostedPoints,
            vouchersClaimed,
            vouchersRedeemed,
          };
        }),
      },
    });
  });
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

test('business focus: cards by default, then filtered to a campaign from its page', async ({
  page,
}) => {
  await signIn(page, 'business');
  await go(page, '/organizations/coffee/vouchers');
  await expect(page.getByText('Welcome drink')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Cards/ })).toBeChecked();
  await page.waitForTimeout(500);
  await shot(page, '01-business-cards');

  await page.getByRole('button', { name: 'Show filters' }).click();
  await expect(page.getByRole('group', { name: 'Campaign' })).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, '02-filter-panel-campaign');
  await page.getByRole('button', { name: 'Hide filters' }).click();

  await go(page, '/organizations/coffee/campaigns/cmp-tet');
  await expect(page.getByRole('link', { name: 'Open in Vouchers' })).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, '03-campaign-open-in-vouchers');
  await page.getByRole('link', { name: 'Open in Vouchers' }).click();
  await expect(page).toHaveURL(/\/vouchers\?campaign=cmp-tet$/);
  await expect(page.getByRole('button', { name: 'Remove filter: Tet week' })).toBeVisible();
  await expect(page.getByText('Welcome drink')).toHaveCount(0);
  await expect(page.getByText('Free latte for Tet')).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, '04-filtered-to-campaign');
});

test('developer focus: the table by default, and a picked view sticks', async ({ page }) => {
  await signIn(page, 'developer');
  await go(page, '/organizations/coffee/vouchers?campaign=none');
  await expect(page.getByRole('radio', { name: /Table/ })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Remove filter: No campaign' })).toBeVisible();
  await expect(page.getByText('Free latte for Tet')).toHaveCount(0);
  await page.waitForTimeout(500);
  await shot(page, '05-developer-table-no-campaign');

  await page.getByRole('radio', { name: /Cards/ }).click();
  await go(page, '/organizations/coffee/campaigns');
  await go(page, '/organizations/coffee/vouchers');
  await expect(page.getByRole('radio', { name: /Cards/ })).toBeChecked();
});

test('campaigns list: what each running or past campaign did', async ({ page }) => {
  await signIn(page, 'business');
  await go(page, '/organizations/coffee/campaigns');
  await expect(
    page.getByText('312 boosted earns, 9,840 points · 228 vouchers claimed, 141 used'),
  ).toBeVisible();
  await expect(
    page.getByText('95 boosted earns, 2,310 points · 61 vouchers claimed, 58 used'),
  ).toBeVisible();
  // A draft has nothing to show.
  await expect(page.getByText(/0 vouchers claimed/)).toHaveCount(0);
  await page.waitForTimeout(500);
  await shot(page, '06-campaigns-list-figures');
});

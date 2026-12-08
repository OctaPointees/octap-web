import { expect, test, type Page } from '@playwright/test';
import { mockMe } from './core';

/**
 * The voucher form starts from how members get it (exchange for points, gift from the merchant,
 * free while stock lasts), fills in that use case's defaults and words, and saves the choice in
 * `metadata.useCase`.
 */

const ORG = 'org-1';

const plan = {
  valid: true,
  errors: [],
  warnings: [],
  cost: {
    currency: 'VND',
    maxCost: '3000000',
    budget: null,
    fitsBudget: null,
    maxSupplyForBudget: null,
  },
  audience: {
    segment: 'all',
    members: 1240,
    canAffordPointsCost: 312,
    activeDays: 30,
    dormantDays: 90,
  },
  history: { days: 90, claimed: 200, redeemed: 76, redeemRate: 0.38, minClaims: 20, note: '' },
  estimate: { usesIfAllClaimed: 38, costIfAllClaimed: '1140000' },
};

/** Signs in as the Owner, opens Vouchers, and records every voucher Core is asked to create. */
async function openVouchers(page: Page) {
  const created: Record<string, unknown>[] = [];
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
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: identity }));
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
        // 1% back, 1 point = 1 ₫ off.
        program: {
          status: 'ACTIVE',
          earnBps: 100,
          pointValueVnd: 1,
          expiryDays: 365,
          initialBudget: 1_000_000,
          budgetCap: 12_000_000,
          policyVersion: 1,
        },
      },
    }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/analytics/voucher-plan`, (route) =>
    route.fulfill({ json: plan }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: [] });
    const body = route.request().postDataJSON();
    created.push(body);
    return route.fulfill({
      status: 201,
      json: {
        ...body,
        id: 'voucher-new',
        organizationId: ORG,
        status: 'DRAFT',
        publishStatus: 'NOT_PUBLISHED',
        suiTermsId: null,
        claimedCount: 0,
        discountType: body.discountType ?? null,
        discountValue: body.discountValue ?? null,
        description: body.description ?? null,
        approval: null,
        batchId: null,
        campaignId: null,
        createdBy: { type: 'USER', id: 'u1' },
        activatedBy: null,
        activatedAt: null,
        createdAt: '2026-12-08T00:00:00.000Z',
        updatedAt: '2026-12-08T00:00:00.000Z',
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('link', { name: /^Vouchers/ }).click();
  await expect(page).toHaveURL(/\/organizations\/coffee\/vouchers$/);
  return created;
}

/** Vietnamese currency formatting puts a no-break space before ₫. */
const vnd = (text: string) => text.replace(/ ₫/g, ' ₫');

test.use({ viewport: { width: 1440, height: 900 } });

test('an exchange voucher starts from the use case, fills its defaults and shows what the points mean', async ({
  page,
}) => {
  const created = await openVouchers(page);
  await page.getByRole('button', { name: 'New voucher' }).first().click();

  // Only the first question until it is answered.
  await expect(page.getByRole('radio', { name: /Exchange for points/ })).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveCount(0);

  await page.getByRole('radio', { name: /Exchange for points/ }).click();
  await expect(page.getByLabel('Per member')).toHaveValue('1');
  await expect(page.getByLabel('Stock (total)')).toHaveValue('100');
  await expect(page.getByLabel('Days after they get it')).toHaveValue('30');

  await page.getByRole('button', { name: /off from/ }).click();
  // The title follows the offer until the merchant types one.
  await expect(page.getByLabel('Title')).toHaveValue(vnd('30.000 ₫ off'));
  await expect(page.getByLabel('Code')).toHaveValue('30-000-OFF');

  await page.getByLabel('Points to exchange').fill('4000');
  await expect(page.getByText(vnd('4,000 points = 4.000 ₫ off'))).toBeVisible();
  await expect(page.getByText(vnd('a member spends ≈ 400.000 ₫ to earn them'))).toBeVisible();
  await expect(page.getByText('the offer returns ≈ 7.5% of that')).toBeVisible();
  const box = page.getByRole('region', { name: 'Before you activate' });
  await expect(box).toContainText('312 of 1,240 members have enough points now');
  await expect(box).toContainText(vnd('The most it can cost: 3.000.000 ₫'));
  await expect(page.getByLabel('Summary')).toContainText('Use within 30 days of getting it');

  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect.poll(() => created.length).toBe(1);
  expect(created[0]).toMatchObject({
    title: vnd('30.000 ₫ off'),
    pointsCost: 4000,
    discountType: 'FIXED_AMOUNT',
    discountValue: '30000',
    totalSupply: 100,
    perMemberLimit: 1,
    validForDays: 30,
    metadata: { useCase: 'exchange' },
  });
});

test('a gift asks no points, warns about an open stock and keeps the code for developers', async ({
  page,
}) => {
  const created = await openVouchers(page);
  await page.getByRole('button', { name: 'New voucher' }).first().click();
  await page.getByRole('radio', { name: /Gift from you/ }).click();

  await expect(page.getByLabel('Points to exchange')).toHaveCount(0);
  await expect(page.getByText('You can send it from')).toBeVisible();
  await expect(
    page.getByText('No stock limit on a free voucher: its cost has no cap.'),
  ).toBeVisible();
  // No code in front of the Owner: it waits, closed, under "For developers".
  const developers = page.locator('details', { hasText: 'For developers' });
  await expect(developers).not.toHaveAttribute('open');
  await expect(page.getByText('octap.grantVoucher')).toBeHidden();
  await developers.locator('summary').click();
  await expect(page.getByText('octap.grantVoucher')).toBeVisible();
  await expect(page.getByLabel('Summary')).toContainText('Gift');

  await page.getByRole('button', { name: 'Free drink' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Free any drink, size M');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect.poll(() => created.length).toBe(1);
  expect(created[0]).toMatchObject({
    pointsCost: 0,
    totalSupply: null,
    perMemberLimit: 1,
    validForDays: 14,
    metadata: { useCase: 'gift' },
  });
});

test('a giveaway needs a stock, an exchange needs points, and claims must leave a day of use', async ({
  page,
}) => {
  const created = await openVouchers(page);
  await page.getByRole('button', { name: 'New voucher' }).first().click();
  await page.getByRole('radio', { name: /Free while stock lasts/ }).click();
  await page.getByRole('button', { name: 'Free delivery' }).click();
  await page.getByLabel('Stock (total)').fill('');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect(page.getByText('A giveaway needs a stock')).toBeVisible();

  await page.getByRole('radio', { name: /Exchange for points/ }).click();
  await page.getByLabel('Stock (total)').fill('50');
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const closes = page.getByLabel('Members can get it until');
  await closes.fill(`${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`);
  await closes.press('Enter');
  await expect(closes).toHaveValue(/\d{4}$/);
  // Closes the date picker before saving. Its closing popup can take the first click on Save,
  // so try again until the errors show: an invalid form never reaches Core.
  await page.getByRole('heading', { name: 'Price and dates' }).click();
  await expect(async () => {
    await page.getByRole('button', { name: 'Save as draft' }).click();
    await expect(page.getByText('Whole points, at least 1')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByText('Members need at least 24 hours to use it')).toBeVisible();
  expect(created).toHaveLength(0);
});

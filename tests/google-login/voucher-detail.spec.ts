import { expect, test, type Page } from '@playwright/test';
import { mockMe, SESSION_COOKIE } from './core';

/**
 * A voucher's own page against a stand-in for Core: the list opens it, `?open=` lands on it, the
 * Copies tab pages through `GET …/vouchers/:id/copies` with its status filter, and the copies show
 * how members got them, their status in business words and their ledger records.
 */

const ORG = 'org-1';
const ID = 'voucher-1';

const voucher = {
  id: ID,
  organizationId: ORG,
  code: 'FREE-LATTE',
  title: 'A free latte',
  description: null,
  pointsCost: 500,
  discountType: 'FREE_ITEM',
  discountValue: null,
  terms: { schema: 'octap.benefit.v1', kind: 'FREE_ITEM', item: 'Latte' },
  publishStatus: 'PUBLISHED',
  suiTermsId: '0xterms',
  refundPolicy: null,
  totalSupply: 100,
  perMemberLimit: 2,
  claimedCount: 12,
  status: 'ACTIVE',
  startsAt: null,
  expiresAt: '2027-12-31T16:59:59.000Z',
  validForDays: null,
  metadata: { useCase: 'exchange' },
  approval: null,
  batchId: null,
  campaignId: null,
  createdBy: { type: 'USER', id: 'u1' },
  activatedBy: { type: 'USER', id: 'u1' },
  activatedAt: '2026-12-02T03:00:00.000Z',
  createdAt: '2026-12-01T03:00:00.000Z',
  updatedAt: '2026-12-02T03:00:00.000Z',
  copyCounts: {
    reserved: 1,
    available: 6,
    redeemed: 4,
    expired: 1,
    cancelled: 0,
    paid: 11,
    expiringSoon: 2,
  },
};

const member = (n: number) => ({
  id: `member-${n}`,
  externalMemberId: `CUS-${n}`,
  displayName: `Member ${n}`,
});

const copy = (n: number, overrides: Record<string, unknown> = {}) => ({
  id: `copy-${n}`,
  voucherId: ID,
  serialCode: `FREE-LATTE-${String(n).padStart(4, '0')}`,
  status: 'AVAILABLE',
  refundPolicy: null,
  claimedAt: '2026-12-05T03:00:00.000Z',
  redeemedAt: null,
  expiresAt: '2027-12-31T16:59:59.000Z',
  reissuedFromOwnershipId: null,
  member: member(n),
  issuedVia: 'PAID_CLAIM',
  pointsPaid: 500,
  orderReference: null,
  claimDigest: `claim-digest-${n}`,
  useDigest: null,
  reason: null,
  ...overrides,
});

const firstPage = [
  copy(1, { status: 'RESERVED', claimDigest: null }),
  copy(2, {
    status: 'REDEEMED',
    redeemedAt: '2026-12-06T03:00:00.000Z',
    orderReference: 'ORDER-778',
    useDigest: 'use-digest-2',
  }),
  copy(3, { issuedVia: 'GRANT', pointsPaid: 0, reason: 'Birthday treat' }),
];
const secondPage = [copy(4)];

/** Signs in as the Owner with one live voucher, and records every copies query Core gets. */
async function signIn(page: Page, start: string) {
  const queries: URLSearchParams[] = [];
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
  // Core's session cookie, so a page opened by its link stays signed in.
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
  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) =>
    route.fulfill({ json: [voucher] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/vouchers/${ID}/copies**`, (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    if (query.get('status') === 'REDEEMED')
      return route.fulfill({ json: { items: [firstPage[1]], nextCursor: null } });
    if (query.get('cursor') === 'copy-3')
      return route.fulfill({ json: { items: secondPage, nextCursor: null } });
    return route.fulfill({ json: { items: firstPage, nextCursor: 'copy-3' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('link', { name: /^Vouchers/ })).toBeVisible();
  if (start) await page.goto(start);
  return queries;
}

test.use({ viewport: { width: 1440, height: 900 } });

test('a live voucher opens its page; the copies page through Core and filter by status', async ({
  page,
}) => {
  const queries = await signIn(page, '');
  await page.getByRole('link', { name: /^Vouchers/ }).click();
  await expect(page).toHaveURL(/\/organizations\/coffee\/vouchers$/);
  await page.getByRole('button', { name: 'Open A free latte' }).click();
  await expect(page).toHaveURL(/\/organizations\/coffee\/vouchers\/voucher-1$/);
  await expect(page.getByRole('heading', { name: 'A free latte' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Overview/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // The Owner sees plain words first; the code waits under For developers.
  await expect(page.locator('details', { hasText: 'For developers' })).not.toHaveAttribute('open');

  await page.getByRole('tab', { name: /Copies/ }).click();
  await expect(page).toHaveURL(/tab=copies/);
  await expect(page.getByRole('tab', { name: /Copies/ })).toContainText('12');
  const rows = page.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  // Status in business words: an exchange waits for the member's signature.
  await expect(rows.nth(0)).toContainText('Pending signature');
  await expect(rows.nth(0)).toContainText('Claiming…');
  await expect(rows.nth(1)).toContainText('Used');
  await expect(rows.nth(1)).toContainText('ORDER-778');
  await expect(rows.nth(1)).toContainText('Claimed ⛓');
  await expect(rows.nth(1)).toContainText('Used ⛓');
  await expect(rows.nth(2)).toContainText('Gift');
  await expect(rows.nth(2)).toContainText('Ready');
  // Why the business gave it, kept by OctaP with the copy.
  await expect(rows.nth(2)).toContainText('Birthday treat');
  await expect(rows.nth(2).getByRole('link', { name: /Member 3/ })).toHaveAttribute(
    'href',
    /members\?open=member-3/,
  );

  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(rows).toHaveCount(4);
  expect(queries.at(-1)?.get('cursor')).toBe('copy-3');

  await page.getByRole('radio', { name: /Used/ }).click();
  await expect(rows).toHaveCount(1);
  expect(queries.at(-1)?.get('status')).toBe('REDEEMED');
});

test('an old ?open= link to a live voucher lands on its page, and its figures add up', async ({
  page,
}) => {
  await signIn(page, `/organizations/coffee/vouchers?open=${ID}`);
  await expect(page).toHaveURL(/\/organizations\/coffee\/vouchers\/voucher-1$/);

  await page.getByRole('tab', { name: /Performance/ }).click();
  // 4 used of the 11 that reached a member (6 ready, 4 used, 1 expired).
  await expect(page.getByText('36% of the copies members received')).toBeVisible();
  // 11 paid copies × 500 points.
  await expect(page.getByText('5,500', { exact: true })).toBeVisible();
  await expect(page.getByText('12 / 100 taken')).toBeVisible();
});

test('an unknown voucher says so, with the way back', async ({ page }) => {
  await signIn(page, '/organizations/coffee/vouchers/nope');
  await expect(page.getByText('Voucher not found')).toBeVisible();
  await page.getByRole('link', { name: 'Vouchers', exact: true }).last().click();
  await expect(page).toHaveURL(/\/organizations\/coffee\/vouchers$/);
});

test('the Owner gives one member a copy with a reason, and follows it until the ledger records it', async ({
  page,
}) => {
  await signIn(page, '');
  const lan = {
    id: 'member-lan',
    endUserId: 'eu-lan',
    displayName: 'Lan Nguyen',
    email: 'lan@example.com',
    phoneNumber: null,
    phoneVerifiedAt: null,
    status: 'ACTIVE',
    externalMemberId: 'CUS-77',
    metadata: null,
    joinedAt: '2026-11-01T03:00:00.000Z',
    level: null,
  };
  const bao = { ...lan, id: 'member-bao', displayName: 'Lan Bao', status: 'BLOCKED' };
  await page.route(`**/v1/console/organizations/${ORG}/members?**`, (route) => {
    const query = new URL(route.request().url()).searchParams;
    return route.fulfill({
      json: { items: query.get('q') ? [lan, bao] : [], nextCursor: null },
    });
  });
  const gives: Record<string, string>[] = [];
  await page.route(`**/v1/console/organizations/${ORG}/vouchers/${ID}/give`, (route) => {
    gives.push(route.request().postDataJSON());
    // The first try gets no answer from Core; the retry goes through.
    if (gives.length === 1) return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
    return route.fulfill({
      status: 201,
      json: {
        voucherOwnershipId: 'copy-99',
        voucherId: ID,
        organizationEndUserId: lan.id,
        serialCode: 'FREE-LATTE-0099',
        status: 'RESERVED',
        pointsDeducted: 0,
        claimedAt: '2026-12-09T03:00:00.000Z',
      },
    });
  });
  // The given copy: issuing on the first read, recorded on the ledger after that.
  let reads = 0;
  await page.route(`**/v1/console/organizations/${ORG}/vouchers/${ID}/copies?**`, (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (query.get('serial') !== 'FREE-LATTE-0099') return route.fallback();
    reads += 1;
    const given = copy(99, {
      member: { id: lan.id, externalMemberId: 'CUS-77', displayName: 'Lan Nguyen' },
      issuedVia: 'GRANT',
      pointsPaid: 0,
      reason: 'Birthday treat',
      ...(reads === 1 ? { status: 'RESERVED', claimDigest: null } : {}),
    });
    return route.fulfill({ json: { items: [given], nextCursor: null } });
  });

  await page.goto(`/organizations/coffee/vouchers/${ID}?tab=copies`);
  await page.getByRole('button', { name: 'Give to a member' }).click();
  const dialog = page.getByRole('dialog');
  // Stock left and the per-member limit, before anything is given.
  await expect(dialog).toContainText('88 of 100 left · Up to 2 per member');

  await dialog.getByPlaceholder('Name or external id').fill('Lan');
  // A blocked member is listed, so the Owner sees why, but can't be picked.
  await expect(dialog.getByRole('option', { name: /Lan Bao/ })).toBeDisabled();
  await dialog.getByRole('option', { name: /Lan Nguyen/ }).click();
  await expect(dialog).toContainText('CUS-77');

  // A reason is required.
  await dialog.getByLabel('Reason').focus();
  await page.keyboard.press('Tab');
  await expect(dialog).toContainText('Write a reason for this gift.');
  await expect(dialog.getByRole('button', { name: 'Give' })).toBeDisabled();
  await expect(dialog).toContainText("Visible to your team. Don't include contact details.");
  await dialog.getByLabel('Reason').fill('  Birthday treat  ');
  await expect(dialog).toContainText("Visible to your team. Don't include contact details.");

  // No answer: the retry sends the same key, so Core resumes rather than giving twice. (The
  // button ignores a click within 400 ms of the last one, so each click retries until it lands.)
  const give = dialog.getByRole('button', { name: 'Give' });
  await expect(async () => {
    await give.click();
    await expect(dialog.getByRole('alert')).toContainText('never given twice', { timeout: 1000 });
  }).toPass();
  await expect(async () => {
    await give.click();
    await expect(dialog).toContainText('Voucher given', { timeout: 1000 });
  }).toPass();
  expect(gives).toHaveLength(2);
  expect(gives[1]).toEqual({
    organizationEndUserId: lan.id,
    reason: 'Birthday treat',
    idempotencyKey: gives[0].idempotencyKey,
  });
  expect(gives[1].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);

  await expect(dialog).toContainText('FREE-LATTE-0099');
  await expect(dialog).toContainText('Recorded on Sui', { timeout: 10_000 });
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
});

test('a paused voucher cannot be given, and says why', async ({ page }) => {
  await signIn(page, '');
  await page.route(`**/v1/console/organizations/${ORG}/vouchers`, (route) =>
    route.fulfill({ json: [{ ...voucher, status: 'PAUSED' }] }),
  );
  await page.goto(`/organizations/coffee/vouchers/${ID}?tab=copies`);
  await expect(page.getByRole('button', { name: 'Give to a member' })).toBeDisabled();
  await expect(page.getByText('It is paused. Resume it to give it.')).toBeVisible();
});

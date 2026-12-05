import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore, startOnMenu } from '../google-login/core';

/**
 * Screenshots of the Owner's Audit page (OCT-349) with fake Core data, and the Developer's
 * permission-denied state. The ledger itself is not reached: Verify shows its "couldn't read"
 * outcome here, never a pass. The files land in test-results/audit-screens/.
 */

const OUT = 'test-results/audit-screens';
const BUSINESS = 'http://localhost:5182';
const ORG = 'org-1';
const DAY = 86_400_000;
const today = Math.floor(Date.now() / DAY) * DAY;
const at = (ms: number) => new Date(ms).toISOString();

const days = Array.from({ length: 8 }, (_, i) => {
  const start = today - (i + 1) * DAY;
  const waiting = i === 0;
  const quiet = i === 3;
  return {
    id: `period-${i}`,
    periodStart: at(start),
    periodEnd: at(start + DAY),
    ledgerCount: quiet ? 0 : 40 + ((i * 17) % 60),
    auditCount: quiet ? 0 : 3 + ((i * 5) % 9),
    status: waiting ? 'SEALING' : 'SEALED',
    archiveStatus: waiting ? 'PENDING' : 'ARCHIVED',
  };
});

const seal = (i: number) => ({
  network: 'testnet',
  packageId: '0xa1f3c9e7b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6',
  sealObjectId: `0x5e41${String(i).padStart(2, '0')}c9d1b7e3f5a9c2d4e6f8a0b1c3d5e7f9a2b4c6d8e0f1a3b5c7d9e2f4a6b8c0d1`,
  transactionDigest: `9Gk${i}Hq2VtX8mZ4pL7wR1nB5cY3sD6fJ0aE9uK2iO8yT4`,
  sealedAt: at(Date.parse(days[i].periodEnd) + 7 * 60_000),
});

const history = [
  [
    'USER',
    'u1',
    'Lan Nguyen',
    'voucher.activated',
    'voucher',
    'v-0001-4c2a',
    { status: { from: 'DRAFT', to: 'ACTIVE' } },
  ],
  ['CREDENTIAL', 'k1', 'POS server', 'credits.earned', 'member', 'm-0042-91be', { points: 120 }],
  [
    'SYSTEM',
    null,
    null,
    'budget.topped_up',
    'organization',
    ORG,
    { budget: { from: 50_000, to: 150_000 } },
  ],
  [
    'USER',
    'u2',
    'Minh Tran',
    'webhook_endpoint.registered',
    'webhook_endpoint',
    'we-77a1',
    { url: 'https://pos.example.com/hooks' },
  ],
  [
    'USER',
    'u1',
    'Lan Nguyen',
    'api_key.issued',
    'api_key',
    'k1',
    { name: 'POS server', environment: 'live' },
  ],
  [
    'SYSTEM',
    null,
    null,
    'change_request.approved',
    'change_request',
    'cr-19',
    { requestType: 'UPDATE_EARN_RATE' },
  ],
  [
    'USER',
    'u1',
    'Lan Nguyen',
    'member.level_set',
    'member',
    'm-0042-91be',
    { level: { from: 'Silver', to: 'Gold' } },
  ],
].map(([type, id, label, action, targetType, targetId, changes], i) => ({
  id: `audit-${i}`,
  occurredAt: at(Date.now() - (i + 1) * 47 * 60_000),
  actor: { type, id, label },
  action,
  target: { type: targetType, id: targetId },
  changes,
}));

async function signIn(page: Page, persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER') {
  const identity = {
    user: {
      id: 'u1',
      email: 'owner@example.com',
      fullName: 'Lan Nguyen',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [{ organizationId: ORG, name: 'Highland Bean', slug: 'coffee', persona }],
    expiresAt: at(Date.now() + DAY),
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
  // The public ledger is out of reach in tests, so a check can only say it couldn't read it.
  await page.route(/fullnode.[a-z]+.sui.io/, (route) => route.abort());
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
    route.fulfill({
      json: [
        { id: 'u1', email: 'owner@example.com', fullName: 'Lan Nguyen', role: 'BUSINESS_OWNER' },
        { id: 'u2', email: 'minh@example.com', fullName: 'Minh Tran', role: 'BUSINESS_DEVELOPER' },
      ],
    }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/api-keys*`, (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route(`**/v1/console/organizations/${ORG}/audit-log*`, (route) => {
    const url = new URL(route.request().url());
    const targetId = url.searchParams.get('targetId');
    const items = targetId ? history.filter((row) => row.target.id === targetId) : history;
    return route.fulfill({ json: { items, nextCursor: null } });
  });
  await page.route(`**/v1/console/organizations/${ORG}/evidence**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const [, periodId, part] = path.split('/evidence')[1].split('/');
    if (!periodId)
      return route.fulfill({
        json: {
          sealedThrough: days[1].periodEnd,
          periodCount: days.length,
          items: days,
          nextCursor: null,
        },
      });
    const i = days.findIndex((day) => day.id === periodId);
    const day = days[i];
    const manifest = {
      format: 'octap.evidence.manifest/v1',
      organizationId: ORG,
      periodStart: day.periodStart,
      periodEnd: day.periodEnd,
      ledger: { count: day.ledgerCount, sha256: 'a'.repeat(64) },
      audit: { count: day.auditCount, sha256: 'b'.repeat(64) },
      previousManifestHash: 'c'.repeat(64),
    };
    if (part === 'verification')
      return route.fulfill({
        json: {
          periodId,
          sealedManifest: manifest,
          recomputedManifest: manifest,
          seal: seal(i),
          computedAt: at(Date.now()),
        },
      });
    return route.fulfill({
      json: {
        ...day,
        manifestHash: 'd'.repeat(64),
        previousManifestHash: 'c'.repeat(64),
        seal: day.status === 'SEALED' ? seal(i) : null,
        archive: { status: day.archiveStatus, walrusBlobId: null, archivedAt: null },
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

test('owner: action history, sealed records, a day and its check', async ({ page }) => {
  await signIn(page, 'BUSINESS_OWNER');
  await expect(page.getByRole('link', { name: 'Audit' }).first()).toBeVisible();
  await go(page, '/organizations/coffee/audit');
  await expect(page.getByRole('heading', { name: 'Audit' })).toBeVisible();
  await expect(page.getByText('voucher.activated')).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, '01-action-history');

  await go(page, '/organizations/coffee/audit?tab=history&targetType=member&targetId=m-0042-91be');
  await expect(page.getByText(/History of Member/)).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '02-history-of-a-member');

  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByRole('tab', { name: 'Sealed records' }).click();
  await expect(page.getByText('Waiting to be sealed')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '03-sealed-records');

  await page.getByRole('row').nth(2).click();
  await expect(page.getByRole('button', { name: /Verify/ })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '04-day');

  await page.getByRole('button', { name: /Verify/ }).click();
  await expect(page.getByText("Couldn't read the public ledger")).toBeVisible({ timeout: 30_000 });
  await shot(page, '05-check-ledger-unreachable');

  await page.getByRole('button', { name: 'How to check it' }).click();
  await expect(page.getByText('How your auditor checks a day')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '06-how-to');
});

test('owner: phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'BUSINESS_OWNER');
  await go(page, '/organizations/coffee/audit?tab=sealed');
  await expect(page.getByText('Waiting to be sealed')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '07-phone');
});

test('developer: no link, and the page says why', async ({ page }) => {
  await signIn(page, 'BUSINESS_DEVELOPER');
  await expect(page.getByRole('link', { name: 'Audit' })).toHaveCount(0);
  await go(page, '/organizations/coffee/audit');
  await expect(page.getByText("You can't view this section")).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '08-developer');
});

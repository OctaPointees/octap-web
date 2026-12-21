import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore } from '../google-login/core';

/**
 * Screenshots of the System Admin's review of a new organization's application, with fake Core
 * data: a company whose certificate and eKYC mostly agree (one face score in the uncertain band),
 * and one sent by someone the legal representative authorized. The files land in
 * test-results/admin-review-screens/.
 */

const OUT = 'test-results/admin-review-screens';
const ADMIN = 'http://localhost:5183';
const DAY = 86_400_000;
const now = Date.now();
const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

const ORG = {
  id: 'org-1',
  name: 'Phở Hà Nội',
  slug: 'pho-ha-noi',
  organizationType: 'COMPANY',
  representativeName: 'Nguyễn Văn An',
  legalName: 'CÔNG TY TNHH PHỞ HÀ NỘI',
  taxId: '0312345678',
  address: '12 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội',
  website: null,
  logoUrl: null,
  termsUrl: null,
  description: null,
  status: 'PENDING',
  verificationStatus: 'IN_REVIEW',
  verifiedAt: null,
  createdAt: iso(-DAY),
  nationalIdLast4: '4821',
  programControlId: null,
  programStatus: null,
  program: null,
  provisioning: null,
};

const REQUEST = {
  id: 'cr-1',
  organizationId: ORG.id,
  organizationName: ORG.name,
  requestType: 'CREATE_ORGANIZATION',
  status: 'PENDING',
  payload: { name: ORG.name, requestedSlug: ORG.slug },
  requesterEmail: 'an.nguyen@phohanoi.vn',
  reviewerEmail: null,
  reviewedAt: null,
  reason: null,
  createdAt: iso(-DAY),
  updatedAt: iso(-DAY),
};

const ATTEMPT = {
  id: 'att-2',
  outcome: 'REVIEW',
  reasons: ['face_match_uncertain'],
  idCard: {
    nationalIdLast4: '4821',
    fullName: 'NGUYỄN VĂN AN',
    dateOfBirth: '1990-04-12',
    expiryDate: '2035-04-12',
    sources: ['qr', 'mrz'],
    conflicts: [],
  },
  faceMatchScore: 0.341,
  liveScore: 0.93,
  createdAt: iso(-DAY + 60_000),
};

const CHECK = {
  organizationId: ORG.id,
  organizationName: ORG.name,
  organizationSlug: ORG.slug,
  organizationStatus: 'PENDING',
  organizationType: 'COMPANY',
  legalName: ORG.legalName,
  taxId: ORG.taxId,
  representativeName: ORG.representativeName,
  nationalIdLast4: ORG.nationalIdLast4,
  verificationStatus: 'IN_REVIEW',
  claimConflict: null,
  applicantName: 'Nguyễn Văn An',
  applicantEmail: REQUEST.requesterEmail,
  attempt: ATTEMPT,
  certificate: {
    status: 'ACCEPTED',
    taxId: ORG.taxId,
    representativeName: 'Nguyễn Văn An',
    nationalIdLast4: '4821',
    uploadedAt: iso(-DAY + 30_000),
    reason: null,
    mimetype: 'application/pdf',
    fileExpiresAt: null,
    fileDeletedAt: null,
  },
  authorization: null,
  photos: ['front', 'back', 'frame-0', 'frame-1', 'frame-2'],
  actions: ['neutral', 'turn_left', 'smile'],
  photosExpireAt: iso(29 * DAY),
  attempts: 2,
};

const DETAIL = {
  organizationId: ORG.id,
  verificationStatus: 'IN_REVIEW',
  verifiedAt: null,
  attemptsUsedUp: false,
  check: CHECK,
  history: [
    ATTEMPT,
    {
      ...ATTEMPT,
      id: 'att-1',
      outcome: 'FAILED',
      reasons: ['spoof_suspected'],
      faceMatchScore: 0.52,
      liveScore: 0.41,
      createdAt: iso(-DAY),
    },
  ],
  reviews: [],
};

async function serveCore(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith('/v1/platform/'),
    (route) => {
      const path = new URL(route.request().url()).pathname.replace('/v1/platform', '');
      if (path === '/change-requests')
        return route.fulfill({ json: { items: [REQUEST], nextCursor: null } });
      if (path === `/organizations/${ORG.id}`) return route.fulfill({ json: ORG });
      if (path === `/verifications/${ORG.id}`) return route.fulfill({ json: DETAIL });
      return route.fallback();
    },
  );
}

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
  await serveCore(page);
  await page.goto(ADMIN);
  // The fake session may sign in by itself; the button shows only when it doesn't.
  const google = page.getByRole('button', { name: 'Continue with Google' });
  if (await google.isVisible({ timeout: 3000 }).catch(() => false)) await google.click();
  await expect(page.getByRole('link', { name: 'Requests' }).first()).toBeVisible();
}

/** The whole page: the app scrolls inside its frame, so the window grows to fit it first. */
async function shot(page: Page, name: string) {
  const size = page.viewportSize() ?? { width: 1920, height: 1080 };
  const extra = await page.evaluate(() => {
    const frames = [...document.querySelectorAll<HTMLElement>('.overflow-y-auto')];
    return Math.max(0, ...frames.map((frame) => frame.scrollHeight - frame.clientHeight));
  });
  await page.setViewportSize({ width: size.width, height: size.height + extra });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.setViewportSize(size);
}

test('application review', async ({ page }) => {
  await signInAdmin(page);
  await page.goto(`${ADMIN}/requests/${REQUEST.id}`);
  await expect(page.getByRole('heading', { name: 'New organization' })).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'application-company');
  await page.getByRole('button', { name: 'VI', exact: true }).click();
  await page.waitForTimeout(500);
  await shot(page, 'application-company-vi');
});

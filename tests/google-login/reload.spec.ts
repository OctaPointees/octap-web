import { expect, test, type Page } from '@playwright/test';
import { SESSION_COOKIE, stubUnmockedCore } from './core';

/**
 * Reloading the portal (OCT-432): signing in with Google also starts Core's console session, kept
 * in an HttpOnly cookie, so a reload or a new tab stays signed in without asking Google again.
 */

const identity = {
  user: {
    id: 'u1',
    email: 'owner@example.com',
    fullName: 'Test Person',
    avatarUrl: null,
    systemRole: 'SYSTEM_USER',
  },
  organizations: [
    { organizationId: 'org-1', name: 'Owner business', slug: 'owner', persona: 'BUSINESS_OWNER' },
    {
      organizationId: 'org-2',
      name: 'Coffee shop',
      slug: 'coffee',
      persona: 'BUSINESS_DEVELOPER',
    },
  ],
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
};

/**
 * Stands in for Google and Core. Core's session is the cookie, set at sign-in like Core does
 * (unless `core.setsCookie` is off, as on a preview the cookie can't reach) and cleared at
 * sign-out. `events` records what the page asked Google for; `requests` what Core was sent.
 */
async function setUp(page: Page) {
  const core = { setsCookie: true, sessionOpen: true };
  const events: string[] = [];
  const requests: Array<{
    path: string;
    authorization?: string;
    console?: string;
    cookie: boolean;
  }> = [];
  let logins = 0;
  const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:5180').origin;
  await stubUnmockedCore(page);
  await page.exposeFunction('gisEvent', (event: string) => events.push(event));
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    let options;
    const token = () => 'header.' + btoa(JSON.stringify({ nonce: options.nonce })) + '.signature';
    window.google = { accounts: { id: {
      initialize(value) { options = value; },
      renderButton(element) {
        const button = document.createElement('button'); button.textContent = 'Continue with Google';
        button.onclick = () => options.callback({ credential: token() });
        element.append(button);
      },
      prompt() { window.gisEvent('prompt'); },
      cancel() {},
      disableAutoSelect() { window.gisEvent('disableAutoSelect'); },
    } } };`,
    }),
  );
  // Every request to Core, with how it was signed in. Registered before the mocks below, so it
  // runs after them only when they fall back.
  page.on('request', async (request) => {
    const path = new URL(request.url()).pathname;
    if (!path.startsWith('/v1/')) return;
    const headers = await request.allHeaders();
    requests.push({
      path,
      authorization: headers.authorization,
      console: headers['x-octap-console'],
      cookie: (headers.cookie ?? '').includes(`${SESSION_COOKIE}=`),
    });
  });
  await page.route('**/v1/console/auth/google', async (route) => {
    logins += 1;
    core.sessionOpen = true;
    if (core.setsCookie)
      await page.context().addCookies([
        {
          name: SESSION_COOKIE,
          value: 'session-1',
          url: `${origin}/v1/console`,
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
    return route.fulfill({ json: identity });
  });
  await page.route('**/v1/console/auth/sign-out', async (route) => {
    core.sessionOpen = false;
    await page.context().clearCookies({ name: SESSION_COOKIE });
    return route.fulfill({ json: { signedOut: true } });
  });
  await page.route('**/v1/console/me', async (route) => {
    const headers = await route.request().allHeaders();
    const bySession =
      core.sessionOpen &&
      (headers.cookie ?? '').includes(`${SESSION_COOKIE}=`) &&
      headers['x-octap-console'] === '1';
    if (!headers.authorization && !bySession)
      return route.fulfill({ status: 401, json: { message: 'Sign in to the console first' } });
    return route.fulfill({ json: identity });
  });
  await page.route('**/v1/console/organization-requests', (route) => route.fulfill({ json: [] }));
  for (const org of identity.organizations) {
    await page.route(`**/v1/console/organizations/${org.organizationId}`, (route) =>
      route.fulfill({
        json: {
          id: org.organizationId,
          name: org.name,
          slug: org.slug,
          status: 'ACTIVE',
          persona: org.persona,
          legalName: null,
          taxId: null,
        },
      }),
    );
    for (const path of ['staff', 'invitations', 'api-credentials'])
      await page.route(`**/v1/console/organizations/${org.organizationId}/${path}`, (route) =>
        route.fulfill({ json: [] }),
      );
  }
  return { core, events, requests, logins: () => logins };
}

/** Signs in with the button, picks the Developer organization and opens API keys. */
async function signInToApiKeys(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('button', { name: 'Open Coffee shop' }).click();
  // A Developer starts on the Developer menu, which lists API keys.
  await expect(page).toHaveURL(/\/organizations\/coffee$/);
  await page.getByRole('link', { name: 'API keys', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'API keys' })).toBeVisible();
}

async function expectOnApiKeys(page: Page) {
  await expect(page).toHaveURL(/\/organizations\/coffee\/api-keys$/);
  await expect(page.getByRole('heading', { name: 'API keys' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Switch organization/ })).toContainText(
    'Coffee shop',
  );
}

test('a first visit asks Core for a session, then shows the Google button without prompting Google', async ({
  page,
}) => {
  const { events, requests } = await setUp(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  expect(events).toEqual([]);
  // Only the session check, by cookie and header (React's dev mode may run it twice).
  const checks = requests.filter((item) => item.path === '/v1/console/me');
  expect(checks.length).toBeGreaterThan(0);
  for (const check of checks)
    expect(check).toEqual({
      path: '/v1/console/me',
      authorization: undefined,
      console: '1',
      cookie: false,
    });
});

test('a reload stays signed in from the session, without Google, on the same page and organization', async ({
  page,
}) => {
  const { events, requests, logins } = await setUp(page);
  await signInToApiKeys(page);
  expect(logins()).toBe(1);

  await page.reload();
  await expectOnApiKeys(page);
  // Google is never asked again, and Core is never sent the Google token after the reload.
  expect(events).toEqual([]);
  expect(logins()).toBe(1);
  const afterReload = requests.slice(
    requests.findLastIndex((item) => item.path === '/v1/console/me'),
  );
  expect(afterReload.length).toBeGreaterThan(1);
  for (const request of afterReload)
    expect(request).toMatchObject({ authorization: undefined, console: '1', cookie: true });
  // No credential in storage: the session id is in an HttpOnly cookie no script can read.
  const readable = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]),
  );
  expect(readable).not.toContain('signature');
  expect(readable).not.toContain('session-1');
});

test('a new tab is signed in too', async ({ page }) => {
  await setUp(page);
  await signInToApiKeys(page);
  const tab = await page.context().newPage();
  await setUp(tab);
  await tab.goto('/organizations/coffee/api-keys');
  await expectOnApiKeys(tab);
});

test('signing out ends the session: a reload, here or in another tab, shows the login page', async ({
  page,
}) => {
  const { events } = await setUp(page);
  await signInToApiKeys(page);
  const tab = await page.context().newPage();
  await setUp(tab);
  await tab.goto('/organizations/coffee/api-keys');
  await expectOnApiKeys(tab);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  expect(events).toEqual(['disableAutoSelect']);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await tab.reload();
  await expect(tab.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('an ended session shows the login page on the next load, with nothing half-loaded', async ({
  page,
}) => {
  const { core } = await setUp(page);
  await signInToApiKeys(page);
  core.sessionOpen = false;

  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'API keys' })).toHaveCount(0);
});

test('where the cookie cannot reach Core, it keeps the Google token for this page only', async ({
  page,
}) => {
  const { core, requests } = await setUp(page);
  core.setsCookie = false;
  await signInToApiKeys(page);
  const apiKeys = requests.filter((item) => item.path.endsWith('/api-credentials')).at(-1);
  expect(apiKeys?.authorization).toMatch(/^Bearer header\./);

  // A preview is another site than Core: nothing to resume from, so a reload asks to sign in.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

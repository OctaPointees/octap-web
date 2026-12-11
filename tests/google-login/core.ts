import type { Page } from '@playwright/test';

/**
 * Answers every Core request a test doesn't mock with an empty 404, instead of letting it reach a
 * real Core. A real Core answers the fixture's fake Google token with 401, and a 401 signs the
 * portal out, so a page that loads something the test doesn't care about (the dashboard's budget or
 * activity, say) would end the test's session. Call it first: Playwright tries the routes added
 * last first, so the test's own mocks still win.
 */
export async function stubUnmockedCore(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith('/v1/'),
    (route) => route.fulfill({ status: 404, json: { message: 'Not mocked in this test' } }),
  );
}

/** The sidebar menu the portal shows first, remembered per browser. */
export type Focus = 'business' | 'developer';

/** Opens the portal with the sidebar on `focus`, so its pages are one click away. */
export async function startOnMenu(page: Page, focus: Focus) {
  await page.addInitScript((value) => {
    try {
      localStorage.setItem('octap.business.focus', value);
    } catch {
      /* The portal falls back to its default. */
    }
  }, focus);
}

/** The console session cookie Core sets at sign-in (OCT-432). */
export const SESSION_COOKIE = 'octap_console_session';

/**
 * Answers `/v1/console/me` with `identity` only for a signed-in request: a bearer token, or the
 * session cookie. Anything else is a 401, as from Core, so a page load without a session shows the
 * sign-in form.
 */
export async function mockMe(page: Page, identity: unknown | (() => unknown)) {
  await page.route('**/v1/console/me', async (route) => {
    const headers = await route.request().allHeaders();
    const signedIn =
      !!headers.authorization || (headers.cookie ?? '').includes(`${SESSION_COOKIE}=`);
    if (!signedIn) return route.fulfill({ status: 401, json: { message: 'Sign in first' } });
    return route.fulfill({ json: typeof identity === 'function' ? identity() : identity });
  });
}

/**
 * Core's onboarding state for the signed-in user: a verified phone and room for more
 * organizations, so the create form shows. Without it the request would reach a real Core.
 */
export async function mockOnboarding(page: Page) {
  await page.route('**/v1/console/me/onboarding', (route) =>
    route.fulfill({
      json: {
        phoneNumber: '+84912345678',
        phoneVerifiedAt: '2026-01-01T00:00:00.000Z',
        organizationCount: 0,
        organizationLimit: 5,
      },
    }),
  );
}

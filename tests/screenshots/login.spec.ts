import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore } from '../google-login/core';

const OUT = 'test-results/login-screens';
const up = (latencyMs: number) => ({ status: 'up', latencyMs });
const report = (status: 'ok' | 'degraded' | 'down') => ({
  status,
  checkedAt: new Date().toISOString(),
  checks: {
    database: up(4),
    redis:
      status === 'down' ? { status: 'down', latencyMs: 0, error: 'Connection refused' } : up(2),
    sui: up(status === 'degraded' ? 2400 : 180),
  },
});

async function openLogin(page: Page, url: string, status: 'ok' | 'degraded' | 'down') {
  await stubUnmockedCore(page);
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google = { accounts: { id: {
        initialize() {},
        renderButton(el) { const b = document.createElement('button'); b.textContent = 'Continue with Google'; el.append(b); },
        disableAutoSelect() {},
      } } };`,
    }),
  );
  await page.route('**/health', (route) =>
    route.fulfill({ status: status === 'down' ? 503 : 200, json: report(status) }),
  );
  await page.goto(url);
  await expect(page.getByRole('contentinfo', { name: 'System status' })).toBeVisible();
  await expect(page.getByText('Checking status')).toBeHidden({ timeout: 15_000 });
}

test('business login', async ({ page }) => {
  await openLogin(page, 'http://localhost:5182', 'ok');
  await page.screenshot({ path: `${OUT}/01-business-login.png` });
});

test('business login, OctaP down', async ({ page }) => {
  await openLogin(page, 'http://localhost:5182', 'down');
  await page.getByRole('button', { name: /OctaP is unavailable/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/02-business-login-down.png` });
});

test('admin login', async ({ page }) => {
  await openLogin(page, 'http://localhost:5183', 'ok');
  await page.screenshot({ path: `${OUT}/03-admin-login.png` });
});

test('admin login, slow', async ({ page }) => {
  await openLogin(page, 'http://localhost:5183', 'degraded');
  await page.getByRole('button', { name: /Some services are slow/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/04-admin-login-slow.png` });
});

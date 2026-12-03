import { defineConfig } from '@playwright/test';

/**
 * Layout screenshots of the billing screens (OCT-331/332) against fake Core data, at 1080p.
 * Run: npx playwright test -c playwright.screenshots.config.ts
 */
export default defineConfig({
  testDir: './tests/screenshots',
  outputDir: './test-results/screenshots-run',
  workers: 1,
  timeout: 60_000,
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1920, height: 1080 },
    colorScheme: 'light',
  },
  webServer: [
    {
      command: 'npm run dev -w @octap/business -- --host localhost --port 5182 --strictPort',
      url: 'http://localhost:5182',
      env: {
        VITE_GOOGLE_CLIENT_ID: 'fixture.apps.googleusercontent.com',
        VITE_CORE_API_URL: '',
        VITE_ENABLE_DEMO_AUTH: 'false',
      },
    },
    {
      command: 'npm run dev -w @octap/admin -- --host localhost --port 5183 --strictPort',
      url: 'http://localhost:5183',
      env: {
        VITE_GOOGLE_CLIENT_ID: 'fixture.apps.googleusercontent.com',
        VITE_CORE_API_URL: '',
        VITE_ENABLE_DEMO_AUTH: 'false',
      },
    },
  ],
});

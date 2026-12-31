import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/results.json' }],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4321',
    browserName: (process.env.PW_BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit',
    ...(process.platform === 'win32' && !process.env.PW_BROWSER ? { channel: 'chrome' } : {}),
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVER ? undefined : {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4321/nicholas-atptit/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});

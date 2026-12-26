import { defineConfig, devices } from '@playwright/test';

/* Runs the built app the way `npm run demo` does, on its own port with its own empty database. */
const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  workers: 1,
  timeout: 90_000,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}`, viewport: { width: 1180, height: 820 }, hasTouch: true, channel: process.env.CI ? undefined : 'chrome' }, // Uses the Google Chrome you already have.
  webServer: {
    command: 'node scripts/reset-demo.mjs data/e2e && npm run demo',
    url: `http://localhost:${PORT}/api/v1/health`,
    env: { PORT: String(PORT), DATA_DIR: 'data/e2e' },
    timeout: 120_000,
  },
});

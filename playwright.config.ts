import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

// Use an installed Chromium/Edge when Playwright's bundled browser is unavailable.
const candidates = [
  process.env.E2E_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));

const PORT = Number(process.env.E2E_PORT || 8790);
const BASE_URL = process.env.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const ADMIN_TOKEN = 'e2e-admin-token-123';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'bohr/qa/test-results',
  use: {
    baseURL: BASE_URL,
    locale: 'zh-CN',
    colorScheme: 'dark',
    viewport: { width: 1440, height: 1000 },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'node server/index.mjs',
        url: `${BASE_URL}/api/health`,
        timeout: 60_000,
        reuseExistingServer: false,
        env: {
          ...process.env,
          PORT: String(PORT),
          HOST: '127.0.0.1',
          DB_PATH: ':memory:',
          ADMIN_TOKEN,
        },
      },
});

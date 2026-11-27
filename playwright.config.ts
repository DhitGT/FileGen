import { defineConfig } from '@playwright/test'

const url = 'http://127.0.0.1:3487'
const command = process.env.FILEGEN_TEST_PREVIEW
  ? 'npm run preview:static -- --port 3487'
  : 'npm run dev -- --host 127.0.0.1 --port 3487'
export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  timeout: 75_000,
  expect: { timeout: 25_000 },
  use: { baseURL: url, launchOptions: { executablePath: process.env.FILEGEN_CHROMIUM } },
  webServer: {
    command,
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})

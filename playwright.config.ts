import { defineConfig } from '@playwright/test';

// Uses an installed browser channel (e.g. PW_CHANNEL=msedge) when the bundled
// Chromium download is unavailable. Runs against the built site (npm run build).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4329/TellAboutThis/',
    channel: process.env.PW_CHANNEL || undefined,
    trace: 'off',
  },
  webServer: {
    command: 'npx astro preview --port 4329 --force',
    url: 'http://localhost:4329/TellAboutThis/',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});

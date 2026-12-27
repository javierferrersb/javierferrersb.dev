import { defineConfig } from '@playwright/test';

const PORT = 4399;
const phone = { viewport: { width: 402, height: 714 }, hasTouch: true, isMobile: true };
const sideways = { viewport: { width: 844, height: 340 }, hasTouch: true, isMobile: true };
const wide = { viewport: { width: 1440, height: 900 }, hasTouch: true };
// Chrome is the one on the computer. WebKit is the engine of Safari.
const chrome = { browserName: 'chromium', channel: 'chrome' } as const;
const safari = { browserName: 'webkit' } as const;

/** The tests run on the build, so `npm test` builds first. */
export default defineConfig({
  testDir: 'tests',
  outputDir: 'node_modules/.cache/tests',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, screenshot: 'only-on-failure' },
  webServer: { command: `npx astro preview --port ${PORT}`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'chrome phone', use: { ...chrome, ...phone } },
    { name: 'chrome sideways', use: { ...chrome, ...sideways } },
    { name: 'chrome wide', use: { ...chrome, ...wide } },
    { name: 'safari phone', use: { ...safari, ...phone } },
    { name: 'safari sideways', use: { ...safari, ...sideways } },
    { name: 'safari wide', use: { ...safari, ...wide } },
  ],
});

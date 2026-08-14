import { defineConfig, devices } from '@playwright/test';

// A project-specific, uncommon port: this portfolio runs many sibling
// projects' dev/preview servers on the same shared machine, and the default
// 4173 is prone to collide with another project's leftover process, which
// `reuseExistingServer` would then happily (and silently) reuse.
const PORT = 20688;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'html',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: BASE_URL,
    // Never reuse a server we didn't start ourselves: on a shared machine
    // running many sibling projects, a process squatting on the same port
    // could otherwise be silently reused and serve a different app entirely.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

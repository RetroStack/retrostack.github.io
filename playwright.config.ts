import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/*
 * E2E_STATIC_EXPORT=1 runs the suite against the static export in `out/`
 * (build it first), which is what ships: its CSP, its service worker and its
 * production bundles. It serves on its own port, so a dev server left running
 * on 3000 can never stand in for it.
 */
const staticExport = !!process.env.E2E_STATIC_EXPORT;
const port = staticExport ? 3100 : 3000;

/*
 * The visual specs run only when asked for: `npm run test:visual` sets
 * PW_VISUAL. Their baselines are recorded on macOS, so anywhere else they can
 * only fail, and `npm run test:e2e` is what a contributor on Linux or Windows
 * runs. Leaving them out of it also stops `validate` and `test:all`, which run
 * both scripts, from running every visual spec twice.
 */
const visual = !!process.env.PW_VISUAL;

// Without this the only sign of a missing build is the web server timing out
// a minute later, on a server that started and has nothing to serve.
if (staticExport && !existsSync(join(__dirname, 'out', 'index.html'))) {
  throw new Error('E2E_STATIC_EXPORT is set but out/index.html does not exist. Run `npm run build` first.');
}

export default defineConfig({
  testDir: './e2e',
  testIgnore: visual ? [] : /\/visual[^/]*\.spec\.ts$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  /*
   * Budgets, not guesses.
   *
   * Locally this runs `workers: undefined` — Playwright's default of half the
   * CPUs, so eight on a sixteen-core machine — with `retries: 0`, all against
   * one `next dev` server that is compiling routes on demand. Under that load
   * the framework defaults are what fail, not the app: a full run produced
   * `browserContext.newPage: Test timeout of 30000ms exceeded` and a
   * `page.setViewportSize` that never returned, on tests that pass in 22s when
   * run on their own.
   *
   * Raising these costs nothing when a test passes — a timeout is only spent
   * when it is exceeded — and it stops a saturated machine reading as a broken
   * app. CI already runs one worker with two retries, so this only makes the
   * local run resemble it.
   */
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'html',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    // Desktop browsers
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    // Mobile devices - full spectrum
    {
      name: 'iphone-se',
      use: {
        viewport: { width: 375, height: 667 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'iphone-16',
      use: {
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'iphone-16-pro-max',
      use: {
        viewport: { width: 430, height: 932 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      },
    },

    // Tablets
    {
      name: 'ipad-mini',
      use: {
        viewport: { width: 744, height: 1133 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'ipad',
      use: {
        viewport: { width: 820, height: 1180 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'ipad-pro-11',
      use: {
        viewport: { width: 834, height: 1194 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'ipad-pro-12',
      use: {
        viewport: { width: 1024, height: 1366 },
        isMobile: true,
        hasTouch: true,
        userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      },
    },

    // Wide desktop
    {
      name: 'desktop-wide',
      use: {
        viewport: { width: 1920, height: 1080 },
      },
    },
  ],
  webServer: {
    command: staticExport ? `python3 -m http.server ${port} --directory out` : 'npm run dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    // Python's server writes a line per request to stderr, which buried the
    // test output in CI. The dev server's stderr is where its errors are.
    stderr: staticExport ? 'ignore' : 'pipe',
  },
});

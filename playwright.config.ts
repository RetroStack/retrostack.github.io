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
 * Whichever server a run starts is told to listen on this machine only. Both
 * Python's server and `next dev` listen on every interface unless told
 * otherwise, which put the site - the gitignored ROMs with it - on the local
 * network for as long as a run lasted.
 *
 * The static server is named by address, because `localhost` may resolve to
 * ::1, where a server bound to 127.0.0.1 is not listening. The dev server
 * keeps the name: Next refuses its dev-only assets to any origin but the
 * hostname it was started with. A dev server that is already running is
 * reused as it is, on whatever its owner bound it to.
 */
const host = staticExport ? '127.0.0.1' : 'localhost';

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
  expect: {
    timeout: 10_000,
    /*
     * What every screenshot is compared with, so no spec restates it.
     *
     * Animations are run to their end first, which is not optional: the header
     * carries the neon flicker, a compile status pulses and Monaco blinks a
     * caret, and all three land mid-cycle otherwise. Two percent of the pixels
     * may differ; a spec that wants it tighter or looser says so at the shot.
     */
    toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.02 },
  },
  reporter: 'html',
  use: {
    baseURL: `http://${host}:${port}`,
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
      use: {
        ...devices['Desktop Firefox'],
        /*
         * The site asks the browser to keep its storage (`navigator.storage.persist()`).
         * Firefox answers with a prompt, and the prompt hangs from the address bar over
         * the top of the page: the pointer leaves the document there, so nothing under
         * it can be hovered. A toolbar tooltip never opened for that reason alone. These
         * two preferences answer the prompt, as Chromium and WebKit answer without one.
         */
        launchOptions: {
          firefoxUserPrefs: {
            'dom.storageManager.prompt.testing': true,
            'dom.storageManager.prompt.testing.allow': true,
          },
        },
      },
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
    command: staticExport ? `python3 -m http.server ${port} --bind ${host} --directory out` : `npm run dev -- --hostname ${host}`,
    url: `http://${host}:${port}`,
    reuseExistingServer: !process.env.CI,
    // Python's server writes a line per request to stderr, which buried the
    // test output in CI. The dev server's stderr is where its errors are.
    stderr: staticExport ? 'ignore' : 'pipe',
  },
});

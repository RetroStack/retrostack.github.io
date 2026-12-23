import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test } from "@playwright/test";
import { gotoSettled } from "./support/settle";

/**
 * The policy the static export ships, in a browser.
 *
 * `scripts/stamp-csp.mjs` adds the hash of every inline script to each
 * exported page's policy, after which the browser runs those and no others.
 * A hash that is missing or wrong stops the page's own scripts - the layout's
 * install hook, or the flight data React hydrates from - and no unit test
 * would notice: the policy is only written into production builds. So every
 * exported tool page is opened here, with the home page and the 404 page that
 * GitHub Pages serves for everything else.
 */

const staticExport = !!process.env.E2E_STATIC_EXPORT;
const OUT = join(process.cwd(), "out");

function exportedPages(): string[] {
  const tools = readdirSync(join(OUT, "tools"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === "index.html")
    .map((entry) => `/${relative(OUT, entry.parentPath).split(sep).join("/")}/`)
    .sort();
  return ["/", "/404.html", ...tools];
}

interface PolicedWindow {
  __refused: string[];
  __pwaInstallPrompt?: unknown;
  __injected?: boolean;
}

test.describe("the policy the static export ships", () => {
  test.skip(!staticExport, "The policy is only written into production builds: run with E2E_STATIC_EXPORT=1 after `npm run build`.");

  for (const route of staticExport ? exportedPages() : ["/"]) {
    test(`${route} runs its own inline scripts and no others`, async ({ page }) => {
      await page.addInitScript(() => {
        const refused: string[] = [];
        (window as unknown as PolicedWindow).__refused = refused;
        document.addEventListener("securitypolicyviolation", (event) => refused.push(`${event.effectiveDirective}: ${event.blockedURI}`));
      });

      // Settled means hydrated, which the flight data's inline scripts have to run for.
      await gotoSettled(page, route);
      // Editors start their workers once they have mounted; a refusal would come then.
      await page.waitForTimeout(1500);

      const seen = await page.evaluate(() => {
        const policed = window as unknown as PolicedWindow;
        // A page under two policies is refused by each, so everything is reported twice.
        const refusedWhileLoading = [...new Set(policed.__refused)];
        const injected = document.createElement("script");
        injected.textContent = "window.__injected = true";
        document.head.appendChild(injected);
        return { refusedWhileLoading, installHookRan: "__pwaInstallPrompt" in policed, injectedRan: policed.__injected === true };
      });

      // Nothing is refused on any page. The ROM export page had one refusal of `eval` until
      // JSZip left: Node's `util`, which it brought along, asks `Function(...)` for generators.
      expect(seen).toEqual({ refusedWhileLoading: [], installHookRan: true, injectedRan: false });
    });
  }
});

/*
 * The service worker is the other thing only the export has: `next dev` never
 * registers one. CI's comment said this job covers it, and nothing in the job
 * looked. A script the policy refuses, or a worker file the build did not
 * stamp, leaves the site working and offline use gone, which no other case
 * would notice.
 */
test.describe("the service worker the static export registers", () => {
  test.skip(!staticExport, "The service worker is only registered by a production build: run with E2E_STATIC_EXPORT=1 after `npm run build`.");

  test("is registered from /sw.js and takes the page over", async ({ page }) => {
    await gotoSettled(page, "/");

    const script = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL ?? null);
    expect(script && new URL(script).pathname).toBe("/sw.js");

    // It claims the page that registered it, so the first visit is already served by it.
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null), { timeout: 30_000 }).toBe(script);
  });
});

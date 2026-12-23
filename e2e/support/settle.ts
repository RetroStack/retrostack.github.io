import type { Page } from "@playwright/test";

/**
 * Wait until a freshly navigated page is ready to be driven.
 *
 * Every spec used to wait on `networkidle`, which Playwright discourages for
 * tests: it resolves after 500 ms of network silence, which is slow, is not a
 * hydration signal (a page can be idle before its client chunks have run) and
 * is fragile (any polling request defers it forever). Readiness here is:
 *
 *   - the `load` event, so every initial script chunk has executed;
 *   - the root layout's hydration marker (`html[data-hydrated]`, set by
 *     `HydrationMarker` in its first effect), so React owns the page;
 *   - the web fonts, so layout is final.
 */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForSelector("html[data-hydrated]", { state: "attached" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** `page.goto` followed by `settle`. */
export async function gotoSettled(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await settle(page);
}

/** `page.reload` followed by `settle`. */
export async function reloadSettled(page: Page): Promise<void> {
  await page.reload();
  await settle(page);
}

/**
 * For screenshots: settle, take `next dev`'s indicator out, then let entry
 * animations and lazily rendered content finish. The delay is the allowance
 * the visual specs already gave themselves; it is explicit here rather than
 * hidden inside `networkidle`'s idle window.
 */
export async function settleForScreenshot(page: Page, delayMs = 500): Promise<void> {
  await settle(page);
  await hideDevIndicator(page);
  await page.waitForTimeout(delayMs);
}

/**
 * Hide `next dev`'s build indicator.
 *
 * It renders a floating badge that says "Compiling…" while a route is being
 * built, so whether it is in a screenshot depends on how warm the dev server is
 * — which is exactly the kind of thing that makes a baseline fail at random.
 */
export async function hideDevIndicator(page: Page): Promise<void> {
  await page.addStyleTag({
    content: "nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }",
  });
}

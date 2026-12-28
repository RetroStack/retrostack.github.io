import { test, expect } from "@playwright/test";
import { gal } from "./support/importedTools";
import { expectNoHorizontalOverflow, expectScrollableToEnd, PHONE } from "./support/layout";

/**
 * The GAL Assembler's five output tabs were unreachable on a phone.
 *
 * The strip laid out 435px of tabs inside a 195px pane with no scroll container
 * of its own, and `body { overflow-x: hidden }` blocked the page from scrolling
 * to them — so Pin Table, Chip Diagram and Internals started at x=357, 433 and
 * 529 in a 390px viewport and could not be reached by wheel or by swipe.
 *
 * These assert the property that matters — every tab can be reached and
 * activated — rather than a particular width, which would just re-encode
 * today's type metrics into a test.
 */
test.describe("GAL output tabs", () => {
  test.use({ viewport: PHONE });

  test("the tab strip scrolls to its last tab on a phone", async ({ page }) => {
    await gal.goto(page);
    await expectScrollableToEnd(page, "[data-gal-tabs]");
  });

  test("every output tab can be activated on a phone", async ({ page }) => {
    await gal.goto(page);
    await gal.waitForCompile(page);

    for (const name of ["JEDEC", "Fuse Table", "Pin Table", "Chip Diagram", "Internals"] as const) {
      const tab = gal.outputTab(page, name);
      // `scrollIntoViewIfNeeded` is the point of the test: it only succeeds
      // because the strip is scrollable now. Clicking then proves the tab is
      // genuinely reachable, not merely present in the DOM.
      await tab.scrollIntoViewIfNeeded();
      await tab.click();
      await expect(tab).toBeVisible();
    }
  });

  test("shows one compile status at a time", async ({ page }) => {
    await gal.goto(page);
    await gal.waitForCompile(page);

    // "Compiling..." and "Compiled" used to render side by side during the
    // debounce, and the extra width wrapped the tab labels onto a second line,
    // so the strip jumped on every keystroke. The status has left the strip,
    // which scrolls, for the head of the pane.
    await expect(gal.status(page)).toHaveText("Compiled");
    await expect(gal.status(page)).toBeInViewport();
    await expect(gal.tabStrip(page).getByText("Compiled")).toHaveCount(0);
  });
});

/**
 * The 50/50 split was unusable below about 1080px.
 *
 * `views/Page.tsx` had no breakpoints at all, so each pane got half the screen
 * whatever the screen was. At 390px that is 195px each: source lines truncated
 * mid-token (`wordWrap` is off), every `*L…` fuse line cut (`whitespace-pre`),
 * and the Examples button laid out at x = -56 — off the left edge of its own
 * page.
 */
test.describe("GAL panes on a small screen", () => {
  test.use({ viewport: PHONE });

  test("stacks the editor above the output instead of splitting the width", async ({ page }) => {
    await gal.goto(page);

    const panes = await page.evaluate(() => {
      // `[data-gal-split]`, not a Tailwind class pair: the view used to be found
      // by `.flex-1.flex`, which is a styling detail and stopped identifying the
      // split container the moment the tool moved onto the shared layout.
      const split = document.querySelector("[data-gal-split]");
      return [...(split?.children ?? [])].map((child) =>
        Math.round(child.getBoundingClientRect().width),
      );
    });

    expect(panes).toHaveLength(2);
    // Both panes take the full width, so neither is a 195px sliver.
    for (const width of panes) expect(width).toBeGreaterThan(300);
  });

  test("does not scroll sideways", async ({ page }) => {
    await gal.goto(page);
    await expectNoHorizontalOverflow(page, `GAL assembler at ${PHONE.width}px`);
  });

  test("keeps the Examples button on screen", async ({ page }) => {
    await gal.goto(page);

    const box = await page.getByRole("button", { name: /examples/i }).first().boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE.width + 1);
  });
});

/**
 * The output pane blanked on every keystroke.
 *
 * `OutputPanel.renderContent` returned its loading state whenever `isCompiling`,
 * unmounting the whole content area — and `ChipInternalsViewer` gates its
 * fit-to-view on a ref that dies with the component, so its zoom dropped back to
 * the fitted default on every character typed. Panning around the chip while
 * editing was impossible.
 */
test.describe("GAL output during a recompile", () => {
  test("keeps the Internals view's zoom across an edit", async ({ page }) => {
    await gal.goto(page);
    await gal.waitForCompile(page);

    // Through the helper, not `getByRole("button")`: the output tabs became
    // real `role="tab"` elements later in this audit, and a button lookup here
    // silently stopped matching anything.
    await gal.openTab(page, "Internals");
    const diagram = page.locator("[data-gal-tabs] ~ * svg").first();
    await expect(diagram).toBeVisible();

    // Zoom away from the fitted default, so a remount is detectable.
    const zoomIn = page.getByRole("button", { name: /zoom in|^\+$/i }).first();
    await zoomIn.click();
    await zoomIn.click();
    const zoomed = await page.locator("text=/\\d+%/").first().textContent();

    // Edit the source. Asserted after the compile settles rather than during
    // it: catching the mid-compile instant is a race, whereas a viewer that was
    // unmounted and rebuilt has refitted and lost this zoom for good.
    // Through `gal.text`, which returns "" until Monaco has loaded rather than
    // throwing. Reading `window.monaco` directly raced the loader on the slower
    // projects — "Cannot read properties of undefined (reading 'editor')" on
    // eight of the eleven, while chromium was always quick enough.
    await expect.poll(() => gal.text(page)).not.toBe("");
    const source = await gal.text(page);
    await gal.setSource(page, `${source}\n`);
    await expect(diagram).toBeVisible();

    expect(await page.locator("text=/\\d+%/").first().textContent()).toBe(zoomed);
  });
});

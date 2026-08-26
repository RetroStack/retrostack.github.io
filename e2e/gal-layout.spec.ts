import { test, expect } from "@playwright/test";
import { gal } from "./support/importedTools";
import { expectScrollableToEnd, PHONE } from "./support/layout";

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
    // so the strip jumped on every keystroke.
    const strip = gal.tabStrip(page);
    await expect(strip.getByText("Compiled")).toBeVisible();
    await expect(strip.getByText("Compiling...")).toBeHidden();
  });
});

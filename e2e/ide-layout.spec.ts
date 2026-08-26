import { test, expect } from "@playwright/test";
import { ide } from "./support/importedTools";

/**
 * IDE toolbar controls were unreachable below about 1400px.
 *
 * The toolbar was a single non-wrapping flex row inside `h-screen
 * overflow-hidden`, so anything past the right edge was gone — and gone for
 * good: `document.scrollWidth === clientWidth` and `scrollTo(9999, 0)` did
 * nothing, so there was no gesture that could bring the missing controls back.
 *
 * Measured before the fix: 1 control unreachable at 1280 (the Debug toggle), 7
 * at 820, and 12 at 390 — Assemble, Example, Save, Load, Share and Tools among
 * them, on screen sizes as ordinary as a 1280px laptop.
 */

/** Widths that bracket the failure: two laptops, a tablet and a phone. */
const WIDTHS = [1920, 1440, 1280, 820, 390] as const;

test.describe("IDE toolbar reachability", () => {
  test("every control is on screen at every width", async ({ page }, testInfo) => {
    // One project: this sets five widths of its own, so a device profile has
    // nothing to add, and booting the IDE is expensive.
    test.skip(testInfo.project.name !== "chromium", "sets its own widths; one project is enough");

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await ide.goto(page);

      const unreachable = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".ide-root > div");
        if (!bar) return null;
        const viewportWidth = document.documentElement.clientWidth;
        const barBottom = bar.getBoundingClientRect().bottom;

        return [...bar.querySelectorAll("button, a")]
          .filter((control) => {
            const box = control.getBoundingClientRect();
            if (box.width === 0) return false;
            // Past either edge, or below the bar it is supposed to be inside.
            return box.right > viewportWidth + 1 || box.left < -1 || box.bottom > barBottom + 1;
          })
          .map((control) => control.getAttribute("aria-label") ?? control.textContent?.trim() ?? "?");
      });

      expect(unreachable, `the IDE toolbar should render at ${width}px`).not.toBeNull();

      // The premise: there are controls to check.
      expect(
        await page.evaluate(
          () => document.querySelectorAll(".ide-root > div button, .ide-root > div a").length,
        ),
      ).toBeGreaterThan(10);

      expect(unreachable, `unreachable at ${width}px: ${unreachable!.join(", ")}`).toEqual([]);
    }
  });
});

import { test, expect } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import { chromiumOnly } from "./support/projects";

/**
 * The compare view rendered at a fixed width regardless of the screen.
 *
 * `ToolContent`'s desktop main area is `flex items-center justify-center`, which
 * makes its child a shrink-to-fit flex item. `DiffView`'s rows are absolutely
 * positioned, so they contribute nothing to the child's intrinsic width, and it
 * collapsed to the same 405px at 1440, 1920 and 2560 alike. On a 2560px screen
 * roughly 1800px sat empty while a two-pane diff scrolled sideways inside its
 * 405 — and the drop zones before any file is loaded were 195px each, too
 * narrow for their own labels.
 */

const WIDTHS = [1440, 1920, 2560] as const;

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

test.describe("compare view width", () => {
  test("fills the space it is given", async ({ page }, testInfo) => {
    // One project: this measures a desktop layout at three widths of its own,
    // so a phone or tablet profile has nothing to add.
    chromiumOnly(testInfo, "desktop-width layout; one project is enough");

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await gotoSettled(page, "/tools/binary-rom-editor/compare");
      await settle(page);

      const measured = await page.evaluate(() => {
        const main = document.querySelector<HTMLElement>(".flex-1.overflow-auto");
        const child = main?.firstElementChild as HTMLElement | null | undefined;
        if (!main || !child) return null;
        return {
          main: Math.round(main.getBoundingClientRect().width),
          child: Math.round(child.getBoundingClientRect().width),
        };
      });

      expect(measured, `compare view should render at ${width}px`).not.toBeNull();

      // The premise: there is real room to fill, so the equality below is not
      // trivially true on a narrow viewport.
      expect(measured!.main).toBeGreaterThan(600);

      expect(
        measured!.child,
        `compare content is ${measured!.child}px inside a ${measured!.main}px area at ${width}px`,
      ).toBe(measured!.main);
    }
  });
});

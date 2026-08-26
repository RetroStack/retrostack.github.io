import { test, expect } from "@playwright/test";
import { logic } from "./support/importedTools";
import { expectNoHorizontalOverflow, PHONE, TABLET } from "./support/layout";

/**
 * The Logic Simulator had no drawing surface on a phone.
 *
 * The side panel is a fixed 280px and the two tool rails are roughly 56px each —
 * 392px of chrome in a 390px viewport. Every child of the editor row except the
 * canvas is `flexShrink: 0`, so the canvas absorbed the whole deficit and
 * measured 0px wide. Not cramped: absent.
 *
 * Measured after the fix: 276px at 390 wide, 706px at 820 (up from 426, because
 * the panel now floats below `lg` rather than taking a column).
 */
test.describe("Logic Simulator layout", () => {
  test("has a canvas with real width on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await logic.goto(page);

    const box = await logic.canvas(page).boundingBox();
    expect(box).not.toBeNull();
    // A generous floor: the assertion is "there is a canvas", not a pixel budget.
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);
  });

  test("does not scroll sideways on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await logic.goto(page);
    await expectNoHorizontalOverflow(page, "/tools/logic");
  });

  test("the properties panel is reachable and dismissible on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await logic.goto(page);

    // Closed by default — the canvas is what the user came for.
    const open = page.getByRole("button", { name: "Open panel" });
    await expect(open).toBeVisible();

    await open.click();
    await expect(page.getByRole("button", { name: "Close panel" })).toBeVisible();
    await expect(page.getByText("Properties")).toBeVisible();

    // Opening it must not take the canvas away again — that is the whole point
    // of floating it rather than putting it back in the flow.
    const box = await logic.canvas(page).boundingBox();
    expect(box!.width).toBeGreaterThan(200);

    // Tap the backdrop to the right of the panel. Clicking its centre would land
    // on the panel itself, which deliberately does not dismiss — the backdrop
    // spans the whole area but the panel sits above it.
    await page.mouse.click(370, 400);
    await expect(open).toBeVisible();
  });

  test("keeps the canvas usable on a tablet", async ({ page }) => {
    await page.setViewportSize(TABLET);
    await logic.goto(page);

    const box = await logic.canvas(page).boundingBox();
    expect(box!.width).toBeGreaterThan(600);
    await expectNoHorizontalOverflow(page, "/tools/logic at tablet width");
  });

  test("keeps the panel in the flow on a desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await logic.goto(page);

    // No toggle above `lg`: the panel sits beside the canvas as it always has.
    await expect(page.getByRole("button", { name: "Open panel" })).toHaveCount(0);
    await expect(page.getByText("Properties")).toBeVisible();
  });
});

/**
 * The device showcase page overflowed on a phone.
 *
 * `views/devices/Page.tsx` laid its title, device picker, caption and catalogue
 * link out in a single non-wrapping flex row, so at 390px the caption and the
 * link pushed 66px past the right edge and took the page with them.
 */
test.describe("Logic device showcase layout", () => {
  test("does not scroll sideways on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await logic.gotoDevices(page);
    await expectNoHorizontalOverflow(page, `logic device showcase at ${PHONE.width}px`);
  });

  test("keeps the device picker on screen", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await logic.gotoDevices(page);

    // The picker was a native `<select>` until it was migrated to the shared
    // dropdown; what is measured is the control, whichever it is.
    const box = await page.getByRole("button", { name: "Device" }).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE.width + 1);
  });
});

/**
 * Toolbar buttons on a touch screen.
 *
 * The rails are icon strips, and 40px squares are below the size a finger can
 * reliably hit. `IconButton` now follows the pointer: 40px with a mouse, 44px on
 * a coarse pointer.
 */
test.describe("Logic toolbar touch targets", () => {
  test("are at least 44px on a touch screen", async ({ page, isMobile }) => {
    test.skip(!isMobile, "only meaningful with a coarse pointer");

    await logic.goto(page);

    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll("button[title]")]
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.width < 60 && Math.abs(r.width - r.height) < 2)
        .map((r) => Math.round(r.width)),
    );

    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(44);
  });
});


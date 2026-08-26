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

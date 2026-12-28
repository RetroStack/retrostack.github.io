import { test, expect } from "@playwright/test";
import { logic } from "./support/importedTools";
import { expectNoHorizontalOverflow, PHONE, TABLET } from "./support/layout";
import { chromiumOnly } from "./support/projects";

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


/**
 * The two tool rails on a window too short for them.
 *
 * Each rail is a column of fixed-size buttons in a row that hides what does
 * not fit. On a 720px-high window the right rail's last actions, Layer Order,
 * Alignment and Distribution, were below the fold with no way to scroll to
 * them, and on a phone so was the left rail's Image tool. None of them has a
 * shortcut. The rails scroll now; and since a scrolling box clips what hangs
 * out of it sideways, their menus and tooltips are placed against the window.
 */
test.describe("Logic tool rails on a short window", () => {
  /** Is the control showing: inside the window, and the thing a click at its centre would land on. */
  async function reachable(page: import("@playwright/test").Page, name: string): Promise<boolean> {
    return page.getByRole("button", { name, exact: true }).evaluate((button) => {
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (y < 0 || y > window.innerHeight || x < 0 || x > window.innerWidth) return false;
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (hit === button || button.contains(hit));
    });
  }
  /** Turn the wheel over a control's rail, as a user would to bring the rest of it up. */
  async function wheelOver(page: import("@playwright/test").Page, name: string, dy: number): Promise<void> {
    const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(200);
  }

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 375, height: 667 },
  ]) {
    test(`every action can be scrolled to at ${viewport.width}×${viewport.height}`, async ({ page }, testInfo) => {
      chromiumOnly(testInfo, "wheel scrolling is measured once, in a desktop browser");
      await page.setViewportSize(viewport);
      await logic.goto(page);

      // The right rail's last action, from its first.
      await wheelOver(page, "Add Device", 2000);
      expect(await reachable(page, "Distribution")).toBe(true);

      // The left rail's last tool, from its first.
      await wheelOver(page, "Select", 2000);
      expect(await reachable(page, "Image")).toBe(true);

      // And the page itself did not move to make it so.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    test(`a rail's menu opens whole, not cut off by the rail, at ${viewport.width}×${viewport.height}`, async ({ page }, testInfo) => {
      chromiumOnly(testInfo, "measured once, in a desktop browser");
      await page.setViewportSize(viewport);
      await logic.goto(page);

      // Layer Order needs a decoration selected: a rectangle is drawn, then clicked.
      await page.getByRole("button", { name: "Rectangle", exact: true }).click();
      const canvas = (await logic.canvas(page).boundingBox())!;
      const at = (fx: number, fy: number) => [canvas.x + canvas.width * fx, canvas.y + canvas.height * fy] as const;
      await page.mouse.move(...at(0.3, 0.3));
      await page.mouse.down();
      await page.mouse.move(...at(0.7, 0.55), { steps: 8 });
      await page.mouse.up();
      await page.mouse.click(...at(0.5, 0.42));

      await wheelOver(page, "Add Device", 2000);
      await page.getByRole("button", { name: "Layer Order", exact: true }).click();
      const entry = page.getByRole("menuitem", { name: "To Front", exact: true });
      await expect(entry).toBeVisible();

      const seen = await entry.evaluate((button) => {
        const box = button.getBoundingClientRect();
        const inWindow = box.left >= 0 && box.top >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight;
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return { inWindow, onTop: hit !== null && (hit === button || button.contains(hit)) };
      });
      expect(seen).toEqual({ inWindow: true, onTop: true });
    });
  }
});

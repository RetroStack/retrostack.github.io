import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { logic } from "./support/importedTools";

/**
 * Five small Logic defects that each cost one interaction.
 *
 * None of them breaks the tool and all five are the kind that make it feel
 * unfinished: a shape drawn at a quarter of its size, a selection that vanishes
 * the instant it is made, a panel stuck on "Wire not found", and two console
 * errors on ordinary actions.
 */

/** Draw a shape from the canvas centre outwards. */
async function draw(
  page: Page,
  tool: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.locator(`button[aria-label="${tool}"], button[title="${tool}"]`).first().click();
  await settle(page);

  const box = await logic.canvas(page).boundingBox();
  await page.mouse.move(box!.x + from.x, box!.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box!.x + to.x, box!.y + to.y, { steps: 12 });
  await page.mouse.up();
  await settle(page);
}

test.describe("Logic decorations", () => {
  test("a shape reaches the cursor rather than half way to it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    // 200 across and 150 down: a 250px drag, by 3-4-5.
    await draw(page, "Circle", { x: 300, y: 250 }, { x: 500, y: 400 });

    // A circle renders as an `<ellipse>` with equal radii — it shares its
    // component with the ellipse tool.
    const circle = await page.evaluate(() => {
      const c = document.querySelector(".decorations-layer ellipse");
      return c
        ? { cx: Number(c.getAttribute("cx")), r: Number(c.getAttribute("rx")) }
        : null;
    });

    expect(circle).not.toBeNull();
    // Centred where the drag began, with the edge on the pointer. Half of 250 —
    // which is what it used to be — is a quarter of the area drawn.
    expect(circle!.r).toBeGreaterThan(240);
    expect(circle!.r).toBeLessThan(260);
  });

  test("stays selected after being drawn", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await draw(page, "Rectangle", { x: 250, y: 220 }, { x: 470, y: 360 });

    // `click` fires after `mouseup`, and the canvas click handler ended by
    // clearing the selection — so the new shape was deselected before it could
    // be seen, and its property panel never appeared.
    await expect(page.getByRole("button", { name: "Line style" })).toBeVisible();
  });

  test("an image placeholder does not request an empty URL", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") problems.push(m.text());
    });

    await logic.goto(page);
    // An image decoration starts as an empty frame — the picture is uploaded
    // afterwards — so `<image href="">` made the browser re-request the page as
    // if it were the image.
    await draw(page, "Image", { x: 250, y: 220 }, { x: 420, y: 340 });

    expect(problems.filter((p) => /empty string.*href|href.*empty string/i.test(p))).toEqual([]);
    // The frame is still drawn, so the user sees what they made.
    expect(await page.locator(".decorations-layer rect").count()).toBeGreaterThan(0);
  });
});

test.describe("Logic export modal", () => {
  test("switching format logs no style conflict", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") problems.push(m.text());
    });

    await logic.goto(page);
    await page.locator('button[aria-label="Export"], button[title*="Export" i]').first().click();
    await settle(page);

    // The buttons mixed a `border` shorthand with a `borderColor` longhand, and
    // React logged a conflict on every switch.
    for (const format of ["SVG", "PDF", "PNG"]) {
      await page.locator("button", { hasText: new RegExp(`^${format}$`) }).first().click();
      await settle(page);
    }

    expect(problems.filter((p) => /conflicting|shorthand|border/i.test(p))).toEqual([]);
  });
});

test.describe("Logic wire selection", () => {
  test("does not outlive the wire it points at", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);

    // A VCC and an LED, wired — plus a second LED to tap onto that wire.
    for (const [name, x, y] of [
      ["VCC (High)", 300, 240],
      ["LED", 600, 240],
      ["LED", 600, 420],
    ] as const) {
      await page.getByRole("button", { name: "Add Device" }).click();
      await settle(page);
      await page.locator(".device-catalog-overlay input").first().fill(name);
      await settle(page);
      await page.locator(".device-catalog-overlay").getByText(name, { exact: true }).first().click();
      await settle(page);
      const box = await logic.canvas(page).boundingBox();
      await page.mouse.click(box!.x + x, box!.y + y);
      await settle(page);
    }

    const box = await logic.canvas(page).boundingBox();
    await page.mouse.click(box!.x + 304, box!.y + 266);
    await settle(page);
    await page.mouse.click(box!.x + 604, box!.y + 256);
    await settle(page);
    expect(new Set(await logic.wirePaths(page)).size).toBe(1);

    // Select that wire, so the properties panel is showing it.
    await page.mouse.click(box!.x + 450, box!.y + 270);
    await settle(page);

    // Now run a second wire from the other LED's pin and end it *on* the first
    // wire. That is what makes a T-junction, and it splits the wire being
    // shown: its id is deleted and two new ones take its place.
    await page.mouse.click(box!.x + 604, box!.y + 436);
    await settle(page);
    await page.mouse.click(box!.x + 450, box!.y + 270);
    await settle(page);

    // The premise: the tap actually split something.
    expect(new Set(await logic.wirePaths(page)).size).toBeGreaterThan(1);

    // And nothing is left pointing at a wire that no longer exists.
    await expect(page.getByText("Wire not found")).toHaveCount(0);
  });
});

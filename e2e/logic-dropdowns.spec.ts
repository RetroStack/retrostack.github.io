import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { logic } from "./support/importedTools";

/**
 * The Logic Simulator used native `<select>` elements — the last seven of the
 * twenty-seven the Chrome audit found.
 *
 * Against the repo's own rule (CLAUDE.md: use `SingleSelectDropdown`), and on a
 * phone they measured 157x25, under the 32px touch minimum. Four are in the
 * decoration property panel, two in the Export modal, one is the device
 * showcase's picker.
 *
 * That last one was the interesting migration. It used `<optgroup>` to group 246
 * devices into categories, and the shared dropdown has no equivalent — so the
 * category moved into the label. That is not a downgrade: the shared dropdown
 * has a search box, so "Gates" now narrows the list to the gates, which an
 * `<optgroup>` could never do.
 *
 * One project each: these assertions do not vary by engine or device, and the
 * editor is expensive to boot.
 */

/** Draw a decoration and select it — the property panel needs something selected. */
async function drawAndSelect(page: Page, tool: "Rectangle" | "Text"): Promise<boolean> {
  const button = page.locator(`button[aria-label="${tool}"], button[title="${tool}"]`).first();
  if ((await button.count()) === 0) return false;
  await button.click();
  await settle(page);

  const box = await logic.canvas(page).boundingBox();
  if (!box) return false;

  await page.mouse.move(box.x + 220, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 440, box.y + 340, { steps: 12 });
  await page.mouse.up();
  await settle(page);

  // A decoration is deselected the instant it is drawn, so click it again. A
  // shape is clicked in the middle of what was dragged; a text is anchored at
  // the start point and is only as big as its own glyphs, so it is clicked
  // through the element rather than at a guessed coordinate.
  if (tool === "Text") {
    await page.locator(".decorations-layer text").first().click();
  } else {
    await page.mouse.click(box.x + 330, box.y + 270);
  }
  await settle(page);
  return true;
}

/**
 * Set a colour input to a value.
 *
 * Two of the four pickers only render once a colour is set — Fill Pattern needs
 * a fill colour, Border Style needs a border colour — so reaching them means
 * setting one first. `fill()` on `input[type=color]` sets the value and fires
 * the events React listens for; a click would open the OS colour picker.
 */
async function setColour(page: Page, label: string, value: string): Promise<void> {
  const row = page.locator("div").filter({ hasText: new RegExp(`^${label}`) }).last();
  await row.locator('input[type="color"]').first().fill(value);
  await settle(page);
}

test.describe("logic device showcase picker", () => {
  test("uses the shared dropdown, not a native select", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.gotoDevices(page);

    await expect(page.locator("select")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Device" })).toBeVisible();
  });

  test("carries the category in the label and can search by it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.gotoDevices(page);

    const picker = page.getByRole("button", { name: "Device" });
    // `<optgroup>` put the category in a heading; the label carries it now.
    await expect(picker).toHaveText(/—/);

    await picker.click();
    await settle(page);

    const all = await page.getByRole("option").count();
    // The premise: this is the 246-device catalogue, not a stub.
    expect(all).toBeGreaterThan(100);

    // Searching by category — the thing `<optgroup>` could not do.
    await page.getByPlaceholder("Search...").fill("Flip-Flop");
    await settle(page);

    const narrowed = await page.getByRole("option").count();
    expect(narrowed).toBeGreaterThan(0);
    expect(narrowed).toBeLessThan(all);
    for (const label of await page.getByRole("option").allTextContents()) {
      expect(label).toMatch(/Flip-Flop/i);
    }
  });

  test("selecting a device shows it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.gotoDevices(page);

    const picker = page.getByRole("button", { name: "Device" });
    const before = (await picker.textContent())?.trim();

    await picker.click();
    await settle(page);
    await page.getByPlaceholder("Search...").fill("74LS00");
    await settle(page);
    await page.getByRole("option").first().click();
    await settle(page);

    expect((await picker.textContent())?.trim()).not.toBe(before);
    await expect(picker).toHaveText(/74LS00/);
    // The showcase followed the choice rather than just the label changing.
    await expect(logic.parseError(page)).toHaveCount(0);
    expect(await logic.deviceCount(page)).toBeGreaterThan(0);
  });
});

test.describe("logic export modal", () => {
  test("uses the shared dropdown for scale and page size", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);

    await page.locator('button[aria-label="Export"], button[title*="Export" i]').first().click();
    await settle(page);

    await expect(page.locator("select")).toHaveCount(0);

    // PNG is the default format, so the scale picker is the one on screen.
    const scale = page.getByRole("button", { name: "Export scale" });
    await expect(scale).toBeVisible();
    await scale.click();
    await settle(page);
    // Numeric, so 4x sorts last rather than between 1x and 2x as text would.
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "1x",
      "2x",
      "4x",
    ]);
    await page.getByRole("option", { name: "2x" }).click();
    await settle(page);
    expect((await scale.textContent())?.trim()).toBe("2x");

    // PDF swaps the scale picker for a page size.
    await page.locator("button", { hasText: /^PDF$/ }).first().click();
    await settle(page);

    const pageSize = page.getByRole("button", { name: "Page size" });
    await expect(pageSize).toBeVisible();
    await pageSize.click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "A4",
      "Letter",
      "Fit to Content",
    ]);
  });
});

test.describe("logic decoration properties", () => {
  test("uses the shared dropdown for a shape's two pickers", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    expect(await drawAndSelect(page, "Rectangle")).toBe(true);

    await expect(page.locator("select")).toHaveCount(0);

    const lineStyle = page.getByRole("button", { name: "Line style" });
    await expect(lineStyle).toBeVisible();

    await lineStyle.click();
    await settle(page);
    // Solid first, then increasingly broken up. Alphabetically this would be
    // Dash-Dot, Dash-Dot-Dot, Dashed, Dotted, Solid — the default, and wrong.
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "Solid",
      "Dashed",
      "Dotted",
      "Dash-Dot",
      "Dash-Dot-Dot",
    ]);
    await page.keyboard.press("Escape");

    // Fill Pattern only appears once the shape has a fill colour.
    await setColour(page, "Fill Color", "#3366cc");
    const fill = page.getByRole("button", { name: "Fill pattern" });
    await expect(fill).toBeVisible();
    await fill.click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "Solid",
      "Diagonal Lines",
      "Cross Hatch",
      "Horizontal Lines",
      "Vertical Lines",
      "Dots",
    ]);
  });

  test("uses the shared dropdown for a text's two pickers", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    expect(await drawAndSelect(page, "Text")).toBe(true);

    await expect(page.locator("select")).toHaveCount(0);

    // Three generic families first, then the named faces — sorting this list
    // alphabetically would put Arial above Sans-serif.
    const font = page.getByRole("button", { name: "Font" });
    await expect(font).toBeVisible();
    await font.click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "Sans-serif",
      "Serif",
      "Monospace",
      "Arial",
      "Georgia",
      "Courier New",
      "Times New Roman",
      "Verdana",
    ]);
    await page.keyboard.press("Escape");

    // Border Style only appears once the text has a border colour. It is the
    // stroke list minus dash-dot-dot, so the slice has to be the right end.
    await setColour(page, "Border Color", "#cc3366");
    const border = page.getByRole("button", { name: "Border style" });
    await expect(border).toBeVisible();
    await border.click();
    await settle(page);
    expect((await page.getByRole("option").allTextContents()).map((t) => t.trim())).toEqual([
      "Solid",
      "Dashed",
      "Dotted",
      "Dash-Dot",
    ]);
  });

  test("changing the line style reaches the drawing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    expect(await drawAndSelect(page, "Rectangle")).toBe(true);

    const dashesBefore = await page.evaluate(
      () =>
        [...document.querySelectorAll("svg [stroke-dasharray]")].map((n) =>
          n.getAttribute("stroke-dasharray"),
        ).length,
    );

    await page.getByRole("button", { name: "Line style" }).click();
    await settle(page);
    await page.getByRole("option", { name: "Dashed", exact: true }).click();
    await settle(page);

    expect((await page.getByRole("button", { name: "Line style" }).textContent())?.trim()).toBe(
      "Dashed",
    );

    // The shape is actually dashed now, not merely labelled so.
    const dashesAfter = await page.evaluate(
      () =>
        [...document.querySelectorAll("svg [stroke-dasharray]")].map((n) =>
          n.getAttribute("stroke-dasharray"),
        ).length,
    );
    expect(dashesAfter).toBeGreaterThan(dashesBefore);
  });
});

import { test, expect } from "@playwright/test";
import { logic } from "./support/importedTools";

/**
 * The Logic editor had no undo.
 *
 * That mattered more here than it would in most tools, because several of its
 * one-click operations visibly mangle a drawing: Align and Distribute moved
 * devices without re-routing their wires, Rotate left diagonals behind, and
 * changing a device's pin count stranded wires on the old pin positions. With no
 * undo, the only way back was to rebuild by hand.
 *
 * `grep -rn "undo\|redo\|clipboard\|paste" src/tools/logic` used to return only
 * doc-comment prose — no implementation at all.
 */

/** Place a device from the catalogue at a point on the canvas. */
async function placeDevice(page: import("@playwright/test").Page, type: string, dx: number, dy: number) {
  await page.getByRole("button", { name: "Add Device" }).click();
  const search = page.locator('input[type="text"]').first();
  await search.fill(type);
  await page.getByText(new RegExp(`^${type}$`)).first().click();
  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + dx, box!.y + dy);
}

test.describe("Logic editor history", () => {
  test("undo and redo a placed device", async ({ page }) => {
    await logic.goto(page);

    const undo = page.getByRole("button", { name: "Undo" });
    const redo = page.getByRole("button", { name: "Redo" });

    // Nothing to undo on an empty sheet.
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    expect(await logic.deviceCount(page)).toBe(0);

    await placeDevice(page, "AND", 300, 220);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    // History settles before committing, so one drag is one step rather than
    // one step per pointer move.
    await expect(undo).toBeEnabled();

    await undo.click();
    await expect.poll(() => logic.deviceCount(page)).toBe(0);
    await expect(redo).toBeEnabled();

    await redo.click();
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
  });

  test("Ctrl+Z and Ctrl+Shift+Z drive the same history", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", 300, 220);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

    await logic.canvas(page).click({ position: { x: 40, y: 40 } });
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => logic.deviceCount(page)).toBe(0);

    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
  });

  test("a new edit clears the redo stack", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", 300, 220);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    const undo = page.getByRole("button", { name: "Undo" });
    const redo = page.getByRole("button", { name: "Redo" });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(redo).toBeEnabled();

    // Doing something new after an undo must not leave a redo that would
    // resurrect a branch the user has moved past.
    await placeDevice(page, "OR", 400, 300);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
    await expect(redo).toBeDisabled();
  });
});

test.describe("Logic device showcase", () => {
  test("opens running, so the caption matches the picture", async ({ page }) => {
    await logic.gotoDevices(page);

    // Run mode is the point: the captions describe a live circuit, and in edit
    // mode the LED stayed dark until the reader pressed Run themselves. The
    // status label reads "Running"/"Paused" in run mode and "Edit Mode" in edit.
    await expect(page.getByText("Edit Mode")).toHaveCount(0);
    await expect(page.getByText(/Running|Paused/).first()).toBeVisible();
  });

  test("does not expose the file toolbar that could empty it", async ({ page }) => {
    await logic.gotoDevices(page);

    // New Schematic used to be one click away here and took the demo to zero
    // devices, on a page nobody expects to be able to break.
    await expect(page.getByRole("button", { name: "New Schematic" })).toHaveCount(0);
  });
});

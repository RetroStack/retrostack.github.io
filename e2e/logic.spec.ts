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

/**
 * The history's settle window, plus a margin.
 *
 * `useSchematicHistory` waits this long for the document to hold still before
 * recording a step, so a drag becomes one undo step rather than one per pointer
 * move. Tests that need two separate steps have to respect it.
 */
const SETTLE_MS = 500;

/**
 * Two places to drop a device, as fractions of the canvas box.
 *
 * Not absolute pixels. The canvas measures 878x582 on a desktop but 253x529 on
 * an iPhone SE, so the (300, 220) and (400, 300) this used to use landed
 * outside it on a phone: the click hit nothing, no device appeared, and the
 * failure read as "undo is broken" rather than "the test aimed off the canvas".
 */
const FIRST_SPOT = { fx: 0.34, fy: 0.38 };
const SECOND_SPOT = { fx: 0.62, fy: 0.58 };

/**
 * Select the device that was placed, by clicking the device itself.
 *
 * Not by clicking the spot it was dropped at. A drop snaps to the schematic
 * grid, and the canvas is at a different zoom on a phone, so the snapped
 * position can be several screen pixels from the click — far enough to miss a
 * symbol that small. `elementFromPoint` at the drop spot returns the device's
 * `path` on a desktop and the bare `svg` on an iPhone SE, which is why copy and
 * paste appeared to be broken on phones when nothing had been selected at all.
 */
async function selectPlacedDevice(page: import("@playwright/test").Page) {
  await page.locator(".devices-layer > *").first().click();
}

/**
 * The runtime panel's tick figure: the value beside its "Tick" label.
 *
 * Below `lg` the side panel floats over the canvas and starts closed, so on a
 * phone it is opened first.
 */
async function runtimeTick(page: import("@playwright/test").Page): Promise<number> {
  const open = page.getByRole("button", { name: "Open panel" });
  if (await open.isVisible()) await open.click();
  const figure = page.locator("span", { hasText: /^Tick$/ }).first().locator("xpath=following-sibling::span[1]");
  return Number(await figure.innerText());
}

/** Place a device from the catalogue at a point on the canvas. */
async function placeDevice(
  page: import("@playwright/test").Page,
  type: string,
  spot: { fx: number; fy: number },
) {
  await page.getByRole("button", { name: "Add Device" }).click();
  const search = page.locator('input[type="text"]').first();
  await search.fill(type);
  await page.getByText(new RegExp(`^${type}$`)).first().click();
  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + box!.width * spot.fx, box!.y + box!.height * spot.fy);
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

    await placeDevice(page, "AND", FIRST_SPOT);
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
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

    await logic.canvas(page).click({ position: { x: 40, y: 40 } });
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => logic.deviceCount(page)).toBe(0);

    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
  });

  test("undo takes back a change made in the Properties panel, and redo makes it again", async ({ page }) => {
    // A config edit is in the document and moves nothing on the drawing,
    // which was all the history watched: it made no step.
    await page.setViewportSize({ width: 1440, height: 900 });
    await logic.goto(page);
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
    await selectPlacedDevice(page);

    const undo = page.getByRole("button", { name: "Undo" });
    const redo = page.getByRole("button", { name: "Redo" });
    const inputs = page.locator('input[type="number"]').first();
    await expect(inputs).toHaveValue("2");
    // The placing has settled into its step: an edit made inside that window would be one step with it.
    await expect(undo).toBeEnabled();

    await inputs.fill("4");
    await inputs.press("Enter");
    await expect(inputs).toHaveValue("4");
    // The edit settles into a step of its own; the redo stack is empty after it.
    await expect(redo).toBeDisabled();

    await undo.click();
    // The device is still there: the undo took back the edit and not the placing.
    await expect(redo).toBeEnabled();
    expect(await logic.deviceCount(page)).toBe(1);
    // Undo puts a whole document back, and nothing is selected in it.
    await selectPlacedDevice(page);
    await expect(inputs).toHaveValue("2");

    await redo.click();
    await expect(redo).toBeDisabled();
    await selectPlacedDevice(page);
    await expect(inputs).toHaveValue("4");
  });

  test("a new edit clears the redo stack", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    const undo = page.getByRole("button", { name: "Undo" });
    const redo = page.getByRole("button", { name: "Redo" });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(redo).toBeEnabled();

    // Doing something new after an undo must not leave a redo that would
    // resurrect a branch the user has moved past.
    await placeDevice(page, "OR", SECOND_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
    await expect(redo).toBeDisabled();
  });
});

/**
 * The clipboard holds values, not ids, so copying something and then deleting it
 * still pastes. An id-based clipboard — the obvious implementation, reusing the
 * existing `duplicateSelected` — would silently do nothing in that case.
 */
test.describe("Logic editor clipboard", () => {
  test("copy and paste a device", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    await selectPlacedDevice(page);
    await page.keyboard.press("ControlOrMeta+c");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => logic.deviceCount(page)).toBe(2);

    // Each paste offsets from the last, so repeats do not land on each other.
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => logic.deviceCount(page)).toBe(3);
  });

  test("cut removes the original and paste brings it back", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    await selectPlacedDevice(page);
    await page.keyboard.press("ControlOrMeta+x");
    await expect.poll(() => logic.deviceCount(page)).toBe(0);

    // This is the case an id-based clipboard would fail: the original is gone.
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
  });

  test("a paste can be undone", async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "AND", FIRST_SPOT);
    await expect.poll(() => logic.deviceCount(page)).toBe(1);

    // Let the place become its own history step before pasting.
    //
    // The history coalesces changes that land inside its settle window, which is
    // what turns a drag into one undo step instead of a hundred. The trade is
    // that two deliberate actions performed inside that window also merge — so
    // this waits, the way a person clicking two different controls would.
    await page.waitForTimeout(SETTLE_MS);

    await selectPlacedDevice(page);
    await page.keyboard.press("ControlOrMeta+c");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => logic.deviceCount(page)).toBe(2);

    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => logic.deviceCount(page)).toBe(1);
  });
});

test.describe("Logic device showcase", () => {
  test("opens running, so the caption matches the picture", async ({ page }) => {
    await logic.gotoDevices(page);

    // Run mode is the point: the captions describe a live circuit, and in edit
    // mode the LED stayed dark until the reader pressed Run themselves. The
    // status label reads "Running"/"Paused" in run mode and "Edit Mode" in edit.
    await expect(page.getByText("Edit Mode")).toHaveCount(0);

    // And running, not only in Run mode. Opening in the mode seeded its name
    // and nothing else: the demo said "Paused", sat at tick 0, and Run mode
    // had no control that could start it.
    await expect(page.getByText("Running").first()).toBeVisible();
    await expect(page.getByText("Paused")).toHaveCount(0);
    await expect.poll(() => runtimeTick(page)).toBeGreaterThan(0);
  });

  test("can be paused and played again", async ({ page }) => {
    await logic.gotoDevices(page);
    await expect.poll(() => runtimeTick(page)).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(page.getByText("Running")).toHaveCount(0);
    const held = await runtimeTick(page);
    await page.waitForTimeout(300);
    expect(await runtimeTick(page)).toBe(held);

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByText("Running").first()).toBeVisible();
    await expect.poll(() => runtimeTick(page)).toBeGreaterThan(held);
  });

  test("does not expose the file toolbar that could empty it", async ({ page }) => {
    await logic.gotoDevices(page);

    // New Schematic used to be one click away here and took the demo to zero
    // devices, on a page nobody expects to be able to break.
    await expect(page.getByRole("button", { name: "New Schematic" })).toHaveCount(0);
  });
});

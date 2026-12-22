import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { logic } from "./support/importedTools";

/**
 * The Logic Simulator, driven the way a person uses it.
 *
 * Before the Chrome audit this tool had no browser coverage beyond "a landmark
 * renders" — 39 lines shared across all seven imported routes, against 401
 * source files. What the audit found was not crashes: the simulation is real and
 * correct. It was the *drawing* lying about it — 22 of 246 showcase devices
 * rendered nothing but "Schematic Parse Error", not one showcase drew a single
 * wire while its caption described what the wires did, Align moved devices and
 * left every wire behind, and Debug mode painted every wire grey.
 *
 * Every one of those is invisible to a smoke test and visible in a screenshot,
 * which is why they survived so long. They are all asserted here.
 */

/** Place a device from the catalogue at a point on the canvas. */
async function placeDevice(page: Page, name: string, dx: number, dy: number): Promise<void> {
  await page.getByRole("button", { name: "Add Device" }).click();
  await settle(page);
  await page.locator(".device-catalog-overlay input").first().fill(name);
  await settle(page);
  await page.locator(".device-catalog-overlay").getByText(name, { exact: true }).first().click();
  await settle(page);

  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + dx, box!.y + dy);
  await settle(page);
}

/**
 * Click a pin, without clicking *on* it.
 *
 * The view opens unpanned at 1x, so a canvas-relative offset is the schematic
 * coordinate. `findPinAtPoint` snaps to the 10px grid and then accepts anything
 * within 8px, so every point in the 10px cell around a pin resolves to it.
 *
 * The offset lands on empty canvas in the same grid cell. It dates from when a
 * click on the pin's own stub selected the device instead (`clickOnPin` and
 * the cases that use it hold that fix), and it stays as the other way a person
 * clicks a pin.
 */
async function clickNearPin(page: Page, pin: { x: number; y: number }): Promise<void> {
  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + pin.x + 4, box!.y + pin.y - 4);
  await settle(page);
}

/**
 * Click on a pin's drawn stub: two pixels up it from the pin's end, which is
 * on the device's own painted geometry and still in the pin's grid cell.
 */
async function clickOnPin(page: Page, pin: { x: number; y: number }): Promise<void> {
  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + pin.x, box!.y + pin.y - 2);
  await settle(page);
}

/**
 * A VCC driving an LED: the smallest circuit that has an input, an output and a
 * wire between them.
 *
 * VCC sits at (300, 240) with its `OUT` pin 30px below its origin
 * (`HEIGHT / 2 + PIN_LENGTH`, 10 + 20); the LED sits at (600, 240) with its `IN`
 * pin 20px below (`HEIGHT / 2`). Both were confirmed against the rendered
 * markup, not guessed.
 */
const VCC = { x: 300, y: 240, pin: { x: 300, y: 270 } };
const LED = { x: 600, y: 240, pin: { x: 600, y: 260 } };

async function buildLitLed(page: Page): Promise<void> {
  await placeDevice(page, "VCC (High)", VCC.x, VCC.y);
  await placeDevice(page, "LED", LED.x, LED.y);

  await clickNearPin(page, VCC.pin);
  await clickNearPin(page, LED.pin);
}

test.describe("Logic editor circuit", () => {
  test("wires a source to an indicator and runs it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await buildLitLed(page);

    expect(await logic.deviceCount(page)).toBe(2);

    // One wire, routed. `WireSegment` draws each wire twice — a wide invisible
    // hit path under the visible one — so the distinct `d` values are the wires.
    const routes = new Set(await logic.wirePaths(page));
    expect(routes.size).toBe(1);
    // Out of the VCC's pin, across, and down into the LED's.
    expect([...routes][0]).toBe("M 300 270 L 600 270 L 600 260");

    await logic.setMode(page, "Run");

    // A VCC drives high, so the LED is on — its body takes the live colour
    // rather than the grey it renders when the input is unknown.
    const lit = await page.evaluate(() => {
      const polygons = [...document.querySelectorAll(".devices-layer polygon")];
      return polygons.some((p) => (p.getAttribute("fill") ?? "") !== "#6b7280");
    });
    expect(lit).toBe(true);
  });

  test("a click on a pin's own stub starts a wire from it", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await placeDevice(page, "VCC (High)", VCC.x, VCC.y);
    await placeDevice(page, "LED", LED.x, LED.y);

    // The device's click handler took the click and selected the device: the
    // canvas, which is what starts a wire, never heard of it.
    await clickOnPin(page, VCC.pin);
    await clickOnPin(page, LED.pin);

    expect([...new Set(await logic.wirePaths(page))]).toEqual(["M 300 270 L 600 270 L 600 260"]);
  });

  test("a click on a device's body still selects the device", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await placeDevice(page, "VCC (High)", VCC.x, VCC.y);
    await placeDevice(page, "LED", LED.x, LED.y);

    const box = await logic.canvas(page).boundingBox();
    await page.mouse.click(box!.x + VCC.x, box!.y + VCC.y);
    await settle(page);
    await page.keyboard.press("Delete");
    await settle(page);

    // The selected device went, and no wire was begun on the way.
    expect(await logic.deviceCount(page)).toBe(1);
    expect(await logic.wirePaths(page)).toEqual([]);
  });

  test("in Debug, a click on a pin's own stub highlights the pin for a sniffer", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await buildLitLed(page);
    await logic.setMode(page, "Debug");
    await expect(page.getByRole("button", { name: "Highlight a pin to add sniffer" })).toBeDisabled();

    // The device's click handler returned at once outside Edit, having already
    // kept the click from the canvas: the toolbar waited for a pin for ever.
    await clickOnPin(page, VCC.pin);

    await expect(page.getByRole("button", { name: "Add Sniffer" })).toBeEnabled();
  });

  test("moving a device re-routes its wire", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await buildLitLed(page);

    const before = new Set(await logic.wirePaths(page));
    expect(before.size).toBe(1);

    // Drag the LED down. The wire has to follow: the audit's finding was
    // operations that moved a device and left the drawing behind, so an
    // unchanged `d` is the signature of the bug.
    const box = await logic.canvas(page).boundingBox();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 160, { steps: 12 });
    await page.mouse.up();
    await settle(page);

    const after = new Set(await logic.wirePaths(page));
    expect(after.size).toBe(1);
    expect([...after][0]).not.toBe([...before][0]);
  });

  test("a device let go of outside the canvas stays where it was let go", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await buildLitLed(page);

    // Drag the LED down and carry on out over the toolbar above the canvas,
    // and let go there. The canvas ended a drag on its own mouse-up only, so
    // it never heard of this one: back over the canvas with no button held,
    // the LED went on following the pointer.
    const box = await logic.canvas(page).boundingBox();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 100, { steps: 8 });
    await page.mouse.move(box!.x + LED.x + 20, box!.y - 30, { steps: 8 });
    await page.mouse.up();
    await settle(page);
    const letGo = await logic.wirePaths(page);

    await page.mouse.move(box!.x + LED.x + 140, box!.y + LED.y + 180, { steps: 8 });
    await settle(page);

    expect(await logic.wirePaths(page)).toEqual(letGo);
  });

  test("Add Device places a device when the Pan mouse mode was on", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await page.getByRole("button", { name: "Pan", exact: true }).click();
    await settle(page);

    // In Pan a click pans. The device to place followed the pointer and no
    // click ever put it down; choosing it goes back to Select now.
    await placeDevice(page, "LED", LED.x, LED.y);

    await expect(page.locator("g.devices-layer > g")).toHaveCount(1);
  });

  test("aligning two devices re-routes their wires", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.goto(page);
    await buildLitLed(page);

    // Put them out of line first, so aligning has something to do.
    const box = await logic.canvas(page).boundingBox();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + LED.x + 20, box!.y + LED.y + 140, { steps: 10 });
    await page.mouse.up();
    await settle(page);

    const before = new Set(await logic.wirePaths(page));
    expect(before.size).toBe(1);

    // Select both with a rubber band from empty canvas. The Alignment menu is
    // disabled until more than one device is selected, which is also the check
    // that this selection actually took.
    //
    // The band stops short of the bottom-right corner because the floating zoom
    // controls sit there. Releasing the mouse over them lands the mouseup on the
    // overlay rather than the sheet, and the selection never commits — which is
    // what happened when the tool moved under the site header and the canvas
    // lost that header's height. Both devices sit at x 300-600, y 240-360, so
    // this box still encloses them with room to spare.
    await page.mouse.move(box!.x + 180, box!.y + 160);
    await page.mouse.down();
    await page.mouse.move(box!.x + 700, box!.y + 430, { steps: 14 });
    await page.mouse.up();
    await settle(page);

    // Open the toolbar's Alignment menu, then take Align Top: the two devices
    // are at different heights after the drag, so it is guaranteed to move one.
    await page.getByRole("button", { name: "Alignment" }).click();
    await settle(page);
    await page.getByRole("button", { name: "Align Top" }).click();
    await settle(page);

    const after = new Set(await logic.wirePaths(page));
    expect(after.size).toBe(before.size);
    // Devices moved, so the drawing must have changed with them.
    expect([...after][0]).not.toBe([...before][0]);
  });
});

/**
 * The showcase catalogue: 246 devices, each with a demo schematic and a caption
 * describing what it does.
 *
 * Two audit findings live here. Twenty-two devices rendered only "Schematic
 * Parse Error" because their demo wired pins the device does not have — 21 of
 * them were not in `known-failing-devices.ts`, so this was uncovered breakage.
 * And *no* showcase drew a wire at all: the format carries logical connections,
 * and the renderer read from the saved-file format's `wires` map, which the
 * showcase format does not populate.
 */
test.describe("Logic device showcase", () => {
  test("every device's demo parses", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "walks the whole catalogue");
    test.setTimeout(300_000);

    await logic.gotoDevices(page);

    const picker = page.getByRole("button", { name: "Device" });
    await picker.click();
    await settle(page);
    const names = (await page.getByRole("option").allTextContents()).map((t) => t.trim());
    await page.keyboard.press("Escape");

    // The premise: this is the full catalogue.
    expect(names.length).toBeGreaterThan(200);

    const broken: string[] = [];
    for (const name of names) {
      await picker.click();
      await page.getByPlaceholder("Search...").fill(name);
      await page.getByRole("option").first().click();
      await settle(page);

      if ((await logic.parseError(page).count()) > 0) broken.push(name);
    }

    expect(broken, `devices whose demo does not parse: ${broken.join(", ")}`).toEqual([]);
  });

  test("a device's demo draws its wiring", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.gotoDevices(page);

    // The default device is the first in the catalogue and has a wired demo.
    await expect(logic.parseError(page)).toHaveCount(0);
    expect(await logic.deviceCount(page)).toBeGreaterThan(1);

    // Zero here for every one of the 224 loadable devices was the bug.
    expect((await logic.wirePaths(page)).length).toBeGreaterThan(0);
  });

  test("wires carry the signal's colour, not one flat grey", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await logic.gotoDevices(page);

    const strokes = await logic.wireStrokes(page);
    expect(strokes.length).toBeGreaterThan(0);

    // A running showcase has both high and low nets, so the wires cannot all be
    // the same colour. They were: `mode !== "run"` painted everything the edit
    // grey, which meant Debug — the mode built for watching propagation — showed
    // device bodies in signal colours and the wires between them in grey.
    expect(new Set(strokes).size).toBeGreaterThan(1);
  });
});

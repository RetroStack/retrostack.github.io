import { test, expect, type Page } from "@playwright/test";
import { settle } from "./support/settle";
import { logic } from "./support/importedTools";

/**
 * Two workflows the Logic Simulator's browser coverage did not reach: running a
 * circuit in Debug mode, and exporting the sheet.
 *
 * Both are browser-only in a way unit tests cannot stand in for. Debug mode
 * installs a compute logger and steps the runtime a tick at a time, and the
 * whole point of it is what the panels then show. Export rasterises the live
 * canvas SVG through an Image and a canvas — neither of which jsdom has — and
 * hands the result to a download, so the unit tests stub exactly the two edges
 * this exercises for real.
 */

/**
 * Click a pin, without clicking *on* it.
 *
 * The same offset `logic-end-to-end.spec.ts` uses and for the same reason: a
 * click landing on the pin's own stub hits the device's painted geometry,
 * whose handler stops propagation before the canvas looks for a pin. This
 * lands on empty canvas in the same 10px grid cell, which resolves to the pin.
 */
async function clickNearPin(page: Page, pin: { x: number; y: number }): Promise<void> {
  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + pin.x + 4, box!.y + pin.y - 4);
  await settle(page);
}

/**
 * Where the two devices go. Both points are inside the narrowest canvas the
 * suite runs on, a phone's 253 px. At the 300 and 520 this file used, a click
 * on a phone landed beside the canvas and placed nothing, so every case there
 * ran on an empty sheet.
 */
const SOURCE = { x: 60, y: 240 };
const BUFFER = { x: 180, y: 240 };
/** A source's pin is 30 px under where it is placed; a buffer's input is 20 px to the left. */
const SOURCE_PIN = { x: SOURCE.x, y: SOURCE.y + 30 };
const BUFFER_INPUT = { x: BUFFER.x - 20, y: BUFFER.y };

/**
 * Bring up the side panel where it is put away.
 *
 * Below 1024 px the panel floats over the canvas behind a button; from there
 * up it is always shown and there is no button. The width decides which, so a
 * button that should be there and is not fails the case.
 */
async function showSidePanel(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 1280) >= 1024) return;
  await page.getByRole("button", { name: "Open panel" }).click();
  await settle(page);
}

/** Place a device from the catalogue at a point on the canvas. */
async function placeDevice(page: Page, name: string, at: { x: number; y: number }): Promise<void> {
  await page.getByRole("button", { name: "Add Device" }).click();
  await settle(page);
  await page.locator(".device-catalog-overlay input").first().fill(name);
  await settle(page);
  await page.locator(".device-catalog-overlay").getByText(name, { exact: true }).first().click();
  await settle(page);

  const box = await logic.canvas(page).boundingBox();
  await page.mouse.click(box!.x + at.x, box!.y + at.y);
  await settle(page);
  // The cases below are about a sheet with something on it.
  await expect.poll(() => logic.deviceCount(page)).toBeGreaterThan(0);
}

test.describe("Logic editor debug mode", () => {
  test.beforeEach(async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "VCC (High)", SOURCE);
  });

  test("offers step controls that run mode does not", async ({ page }) => {
    await logic.setMode(page, "Run");
    await showSidePanel(page);
    await expect(page.getByText("Step Size (propagation levels)")).toBeHidden();

    await logic.setMode(page, "Debug");

    // Stepping a level of propagation at a time is the one thing debug mode is for.
    await expect(page.getByText("Step Size (propagation levels)")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Step/ })).toBeVisible();
  });

  test("offers a tick log that run mode does not", async ({ page }) => {
    await logic.setMode(page, "Run");
    await showSidePanel(page);
    await expect(page.getByRole("tab", { name: "Tick Log" })).toBeHidden();

    await logic.setMode(page, "Debug");

    await expect(page.getByRole("tab", { name: "Tick Log" })).toBeVisible();
  });

  test("the tick log starts empty and invites a step", async ({ page }) => {
    await logic.setMode(page, "Debug");
    await showSidePanel(page);
    await page.getByRole("tab", { name: "Tick Log" }).click();

    await expect(page.getByText(/Step through ticks to see compute history/i)).toBeVisible();
  });

  test("records what each step computed, once a value has somewhere to go", async ({ page }) => {
    // A buffer downstream of the source, wired to it. An entry is written for a
    // device whose compute produced outputs, so a source on its own — or a lamp
    // that produces none — logs nothing however many ticks are stepped.
    await placeDevice(page, "Buffer", BUFFER);
    await expect.poll(() => logic.deviceCount(page)).toBe(2);
    await clickNearPin(page, SOURCE_PIN);
    await clickNearPin(page, BUFFER_INPUT);
    await logic.setMode(page, "Debug");
    await showSidePanel(page);

    // Step from the Debug tab; the log is on its own tab beside it.
    for (let i = 0; i < 4; i += 1) {
      await page.getByRole("button", { name: /^Step/ }).click();
      await settle(page);
    }
    await page.getByRole("tab", { name: "Tick Log" }).click();

    await expect(page.getByText(/Step through ticks to see compute history/i)).toBeHidden();
    await expect(page.getByText(/Tick \d+/).first()).toBeVisible();
  });

  test("keeps the circuit when leaving debug mode again", async ({ page }) => {
    await logic.setMode(page, "Debug");
    await showSidePanel(page);
    await page.getByRole("button", { name: /^Step/ }).click();
    await settle(page);

    await logic.setMode(page, "Edit");

    expect(await logic.deviceCount(page)).toBe(1);
  });
});

test.describe("Logic editor export", () => {
  test.beforeEach(async ({ page }) => {
    await logic.goto(page);
    await placeDevice(page, "VCC (High)", SOURCE);
  });

  /** Open the export dialog and pick a format. */
  async function openExport(page: Page, format: "PNG" | "SVG" | "PDF"): Promise<void> {
    await page.getByRole("button", { name: "Export" }).click();
    await expect(page.getByText("Export Schematic")).toBeVisible();
    await page.getByRole("button", { name: format, exact: true }).click();
  }

  test("downloads an SVG of the sheet", async ({ page }) => {
    await openExport(page, "SVG");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).last().click();
    const file = await download;

    expect(file.suggestedFilename()).toBe("schematic.svg");
  });

  test("the exported SVG is a standalone document with the circuit in it", async ({ page }) => {
    await openExport(page, "SVG");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).last().click();
    const stream = await (await download).createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const svg = Buffer.concat(chunks).toString("utf8");

    expect(svg).toContain("<?xml");
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("viewBox");
    // The grid is excluded from the export; the device is not.
    expect(svg).not.toContain('fill="url(#grid)"');
    expect(svg.length).toBeGreaterThan(500);
  });

  test("downloads a PNG, which only a real browser can rasterise", async ({ page }) => {
    await openExport(page, "PNG");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).last().click();
    const file = await download;
    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const png = Buffer.concat(chunks);

    expect(file.suggestedFilename()).toBe("schematic.png");
    // The PNG signature, so a zero-byte or HTML-error download fails here.
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  });

  test("downloads a PDF", async ({ page }) => {
    await openExport(page, "PDF");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).last().click();
    const file = await download;
    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const pdf = Buffer.concat(chunks);

    expect(file.suggestedFilename()).toBe("schematic.pdf");
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  test("says so rather than downloading an empty file when the sheet is empty", async ({ page }) => {
    await logic.goto(page);
    await page.getByRole("button", { name: "Export" }).click();
    await expect(page.getByText("Export Schematic")).toBeVisible();

    await page.getByRole("button", { name: "Export", exact: true }).last().click();
    await settle(page);

    // Next's route announcer is also role="alert", so this names the message.
    await expect(page.getByText("Export failed: The sheet is empty, so there is nothing to export.")).toBeVisible();
  });
});

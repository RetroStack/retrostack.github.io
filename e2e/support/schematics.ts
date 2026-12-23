import { expect, type Locator, type Page } from "@playwright/test";
import { suppressStorageInfoToast } from "./firstRunOverlays";
import { settle } from "./settle";

/** The KiCad Viewer's routes, and the hosted board most tests drive. */
export const LIBRARY = "/tools/schematics/";
export const REV_G = "/tools/schematics/trs80-model-i-g-e1/";

export type PaneName = "Schematic" | "PCB";

export const pane = (page: Page, name: PaneName) => page.getByRole("region", { name, exact: true });
/** A pane's title bar: the first child of its region. */
export const paneBar = (page: Page, name: PaneName) => pane(page, name).locator(":scope > div").first();
export const inspector = (page: Page) => page.getByRole("region", { name: "Net inspector" });
export const schematicCanvas = (page: Page) => page.getByLabel(/^Schematic sheet/);
export const boardCanvas = (page: Page) => page.getByLabel("Printed circuit board");
/** The hover tooltip of one view. The site's own tooltips are portaled to the body, so scoping to the canvas's container keeps them out. */
export const canvasTooltip = (canvas: Locator) => canvas.locator("xpath=..").getByRole("tooltip");

/** A link parameter; the viewer rewrites the link at most every 250 ms, so callers poll. */
export const param = (page: Page, name: string) => new URL(page.url()).searchParams.getAll(name).join("|");

/** Keeps the one-time storage toast from covering the views' lower corners. */
export async function prepareViewer(page: Page): Promise<void> {
  await suppressStorageInfoToast(page);
}

/**
 * Opens a page of the viewer and waits until the schematic is drawn. A route's first visit under
 * `next dev` compiles it, and a main board's bundle is several megabytes, hence the long wait.
 */
export async function openViewer(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await settle(page);
  await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });
}

export async function search(page: Page, query: string): Promise<void> {
  const box = page.getByRole("combobox", { name: "Search nets, parts and pins" });
  await box.fill(query);
  await expect(page.getByRole("option").first()).toBeVisible();
  await box.press("Enter");
}

/** Clicks the schematic canvas a few pixels below its centre, where a located pin lies. */
export async function clickNearCentre(page: Page, modifiers: ("Shift" | "ControlOrMeta")[] = []): Promise<void> {
  const canvas = schematicCanvas(page);
  const area = await box(canvas);
  await canvas.click({ position: { x: area.width / 2, y: area.height / 2 + 3 }, modifiers });
}

/** Moves the pointer to the centre of a view, where a located pin is shown, or `dx` right and `dy` down from it. */
export async function hoverCentre(page: Page, canvas: Locator, dx = 0, dy = 0): Promise<void> {
  const area = await box(canvas);
  await page.mouse.move(area.x + area.width / 2 + dx, area.y + area.height / 2 + dy);
}

/** The tooltip at the centre of a view (or `dx`, `dy` from it), hovered afresh from a corner so it describes the view as it is now. */
export async function centreText(page: Page, canvas: Locator, dx = 0, dy = 0): Promise<string> {
  const area = await box(canvas);
  await page.mouse.move(area.x + 1, area.y + 1);
  await hoverCentre(page, canvas, dx, dy);
  const tooltip = canvasTooltip(canvas);
  return (await tooltip.count()) ? ((await tooltip.textContent()) ?? "") : "";
}

/** Where an element is. One that is hidden has no box, and says so here by name, not as a null read further on. */
export async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error(`${locator} has no box`);
  return found;
}

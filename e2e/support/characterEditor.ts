import { expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./settle";

/**
 * The "Edit" quick action every library card carries - one per card, so it
 * doubles as the card count. Cards are not links: they open through this
 * button (or the card menu), which is why the older `a[href*="/edit?id="]`
 * selector found nothing.
 */
export function libraryEditButtons(page: Page) {
  return page.getByRole("button", { name: "Edit", exact: true });
}

/**
 * Wait until the library has loaded at least one set. 30s is an upper bound
 * for seeding the built-in sets while a cold `next dev` compiles the route
 * under a parallel run, not a delay - it resolves in a few seconds.
 */
export async function waitForLibrary(page: Page): Promise<void> {
  await expect(libraryEditButtons(page).first()).toBeVisible({ timeout: 30_000 });
}

/** The editor's drawing canvas. The sidebar's thumbnails are canvases too, and come first in the DOM. */
export function editorCanvas(page: Page) {
  return page.getByTestId("editor-canvas").locator("canvas").first();
}

/**
 * What the editor canvas has drawn, as a string to compare with an earlier one.
 *
 * Read from the canvas itself rather than a screenshot of it, so a tooltip or
 * a toast over the canvas is not mistaken for a change to the character.
 */
export function canvasPixels(page: Page): Promise<string> {
  return editorCanvas(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
}

/**
 * Open the first character set in the library the way a user does: from the
 * library page, through its card's Edit action. Waits for the editor canvas.
 */
export async function openFirstCharacterSet(page: Page): Promise<void> {
  await gotoSettled(page, "/tools/character-rom-editor");
  await waitForLibrary(page);
  await libraryEditButtons(page).first().click();

  // The URL changes once the edit route has rendered; same cold-compile bound as above.
  await page.waitForURL(/\/edit\/?\?id=/, { timeout: 30_000 });
  await settle(page);

  // The canvas is the editor's own readiness signal
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 5000 });
}

/**
 * Open a known character set directly by id, for screenshots.
 *
 * Navigating straight to the edit URL removes any dependency on library
 * markup (the visual editor baselines used to fail on every project because
 * the click-through navigation broke). The library is still visited first so
 * the built-in sets are stored before the editor reads one back.
 *
 * `id` is a bundled set's key, which is stable where a file's own id is not.
 * The editor finds the set by it and moves the address on to the file's id,
 * so this waits for the canvas, which is the editor's own readiness signal: a
 * fixed pause was shorter than that second load on a busy machine, and the
 * shot was of the spinner. The last pause is for the entry animations.
 */
export async function openCharacterSet(page: Page, id: string): Promise<void> {
  await gotoSettled(page, "/tools/character-rom-editor");
  await waitForLibrary(page);

  await gotoSettled(page, `/tools/character-rom-editor/edit?id=${id}`);
  await expect(page.getByText("Loading character set...")).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 30_000 });
  await settle(page);
  await page.waitForTimeout(1000);
}

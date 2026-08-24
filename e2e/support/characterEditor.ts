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
 * the built-in sets are seeded into IndexedDB before the editor reads one
 * back by id; the pauses give that seeding, and then the editor's entry
 * animations, time to finish before a shot is taken.
 */
export async function openCharacterSet(page: Page, id: string): Promise<void> {
  await gotoSettled(page, "/tools/character-rom-editor");
  await page.waitForTimeout(1500);

  await gotoSettled(page, `/tools/character-rom-editor/edit?id=${id}`);
  await page.waitForTimeout(1000);
}

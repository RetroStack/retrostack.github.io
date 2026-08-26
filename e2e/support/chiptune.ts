import { expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./settle";

/** The id of the smallest built-in song — the fastest thing to load. */
export const BLIP_TEST_ID = "builtin-blip-test";

/** The flagship, which is the one with two chips, sections and a chord track. */
export const NEON_ARCADE_ID = "builtin-neon-arcade";

/**
 * The "Edit" quick action each library card carries.
 *
 * One per card, so it doubles as the card count — the same shape the character
 * editor's helper uses, because both libraries are built on `LibraryCardBase`.
 */
export function libraryEditButtons(page: Page) {
  return page.getByRole("button", { name: "Edit", exact: true });
}

/**
 * Wait until the library has seeded and rendered its songs.
 *
 * 30s is an upper bound for seeding three songs into IndexedDB while a cold
 * `next dev` compiles the route under a parallel run, not a delay — it resolves
 * in a few seconds.
 */
export async function waitForLibrary(page: Page): Promise<void> {
  await expect(libraryEditButtons(page).first()).toBeVisible({ timeout: 30_000 });
}

/**
 * Open the studio on a known song, the long way round.
 *
 * The library is visited first because that is the ordinary route into the
 * editor and these tests are about what happens once you are there. Going
 * straight to the edit URL also works — the editor seeds on a miss — and
 * `openSongDirectly` covers exactly that.
 */
export async function openSong(page: Page, id: string): Promise<void> {
  await gotoSettled(page, "/tools/chiptune-studio");
  await waitForLibrary(page);

  await gotoSettled(page, `/tools/chiptune-studio/edit/?id=${id}`);

  // The arrangement is the editor's own readiness signal: it renders only once
  // the song has come back from storage.
  await expect(page.getByTestId("arrangement-grid")).toBeVisible({ timeout: 30_000 });
  await settle(page);
}

/**
 * Open the studio straight from a URL, without visiting the library first.
 *
 * This is what a bookmark, a shared link and a reload of the edit page all do,
 * and on a profile that has never opened the library there is nothing seeded for
 * the editor to find unless it seeds for itself.
 */
export async function openSongDirectly(page: Page, id: string): Promise<void> {
  await gotoSettled(page, `/tools/chiptune-studio/edit/?id=${id}`);
  await expect(page.getByTestId("arrangement-grid")).toBeVisible({ timeout: 30_000 });
  await settle(page);
}

/**
 * Open the first song in the library the way a user does, through its card.
 */
export async function openFirstSong(page: Page): Promise<void> {
  await gotoSettled(page, "/tools/chiptune-studio");
  await waitForLibrary(page);
  await libraryEditButtons(page).first().click();

  await page.waitForURL(/\/edit\/?\?id=/, { timeout: 30_000 });
  await settle(page);
}

export function clipBlocks(page: Page) {
  return page.locator("[data-clip-id]");
}

/**
 * Select a clip so the pattern editor opens beneath the arrangement.
 *
 * The roll is not rendered until a clip is selected — there is no pattern to
 * show — so any test that touches notes goes through here first.
 *
 * Activated by keyboard rather than clicked. A clip block carries no click
 * handler of its own: the arrangement hit-tests pointers against the *resolved*
 * clip spans on the surface above, so a click has to land on the surface, while
 * Enter on the focused block is the block's own path and does not depend on
 * where the pointer went.
 */
export async function selectFirstClip(page: Page): Promise<void> {
  const clip = clipBlocks(page).first();
  await clip.focus();
  await clip.press("Enter");

  await expect(page.getByTestId("piano-roll").or(page.getByTestId("drum-grid"))).toBeVisible({ timeout: 10_000 });
}

/**
 * Stop everything that moves, before a screenshot.
 *
 * The playhead is a `rAF`-driven transform and the meters and scope redraw at
 * frame rate; any of them inside a baseline makes it flake on every run. Note
 * that the transport is stopped rather than merely paused, so the playhead
 * returns to the start and is in the same place in every shot.
 */
export async function freezeForScreenshot(page: Page): Promise<void> {
  // Only if it is actually playing. Clicking a transport button leaves the
  // pointer on it and its tooltip in the shot, so the click is worth avoiding
  // when there is nothing to stop — which, in a test that never pressed Play,
  // is always.
  const playing = page.getByRole("button", { name: "Pause", exact: true });
  if (await playing.isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  }

  await page.waitForTimeout(300);
}

/**
 * Hide `next dev`'s build indicator.
 *
 * It renders a floating badge that says "Compiling…" while a route is being
 * built, so whether it is in a screenshot depends on how warm the dev server is
 * — which is exactly the kind of thing that makes a baseline fail at random.
 */
export async function hideDevIndicator(page: Page): Promise<void> {
  await page.addStyleTag({
    content: "nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }",
  });
}

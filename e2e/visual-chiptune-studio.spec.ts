/**
 * Visual regression tests for Chiptune Studio.
 *
 * The whole tool is new, so these baselines are the first record of what it
 * looks like — and the plan's own acceptance criterion is that it reads as a
 * sibling of the Character ROM Editor rather than as a different product. That
 * is a human judgement made by putting the two sets of PNGs side by side; what
 * these tests do is make sure the judgement, once made, stays true.
 *
 * **Everything that moves is stopped first.** The playhead is a `rAF`-driven
 * transform, the mixer's meters redraw at frame rate and the scope is an
 * animation by definition. Any of them inside a shot flakes every baseline on
 * every run, so `freezeForScreenshot` stops the transport — stops, not pauses,
 * so the playhead is back at row zero and in the same place in every shot.
 *
 * Baselines live in e2e/visual-chiptune-studio.spec.ts-snapshots/.
 */

import { test, expect } from "@playwright/test";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";
import {
  BLIP_TEST_ID,
  freezeForScreenshot,
  NEON_ARCADE_ID,
  openSong,
  selectFirstClip,
} from "./support/chiptune";

/**
 * Seeding three songs into IndexedDB before the editor can read one back is
 * slower than a static page, and the 30s waits inside the helpers have to fit
 * with room to spare, so a genuinely slow load fails on the wait — with a
 * message naming what is missing — rather than on the test timeout.
 */
test.describe.configure({ timeout: 90_000 });

const SHOT = { maxDiffPixelRatio: 0.02 } as const;
const FULL_SHOT = { ...SHOT, fullPage: true } as const;

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

test.describe("Chiptune Studio Visual Regression - Library", () => {
  test("library with the built-in songs", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await expect(page.getByText("Neon Arcade", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    // The cards show relative times, which read "just now" for songs seeded at
    // the start of the run — the same assumption the character editor's
    // baselines already make, so nothing is masked here either.
    await expect(page).toHaveScreenshot("chiptune-library.png", FULL_SHOT);
  });

  test("new song templates", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio/new/");
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("chiptune-new.png", FULL_SHOT);
  });
});

test.describe("Chiptune Studio Visual Regression - The studio", () => {
  /**
   * Studio shots run on the desktop browser projects only.
   *
   * The layout keys on CSS breakpoints (`useIsSmallScreen` is max-width 1023px),
   * which the three desktop projects already pin once per engine. The eight
   * emulated projects add touch, a user agent and a device pixel ratio — none of
   * which this layout reacts to — so they would cost eight baselines per shot
   * without adding a signal.
   */
  test.beforeEach(async ({ isMobile }) => {
    test.skip(Boolean(isMobile), "studio shots run on the desktop browser projects only");
  });

  test("arrangement with the flagship loaded", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    await expect(page).toHaveScreenshot("chiptune-arrangement.png", FULL_SHOT);
  });

  test("piano roll", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await selectFirstClip(page);
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    await expect(page.getByTestId("piano-roll")).toHaveScreenshot("chiptune-piano-roll.png", SHOT);
  });

  test("drum grid", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);

    const drumClip = page.getByRole("button", { name: /^Drums,/ }).first();
    await drumClip.focus();
    await drumClip.press("Enter");
    await expect(page.getByTestId("drum-grid")).toBeVisible({ timeout: 10_000 });
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    await expect(page.getByTestId("drum-grid")).toHaveScreenshot("chiptune-drum-grid.png", SHOT);
  });

  test("chord lane", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    await expect(page.getByTestId("chord-lane")).toHaveScreenshot("chiptune-chord-lane.png", SHOT);
  });

  test("chord lane on a short song", async ({ page }) => {
    // The shot above is of a thirty-two bar song, where the lane is wide enough
    // for its empty-state hint to fit on one line — which is why it never showed
    // the hint wrapping out of the lane and over the ruler and the first clip.
    // Four bars is the case that broke.
    await openSong(page, BLIP_TEST_ID);
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    await expect(page.getByTestId("chord-lane")).toHaveScreenshot("chiptune-chord-lane-short.png", SHOT);
  });

  test("mixer", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);
    await hideDevIndicator(page);
    await freezeForScreenshot(page);

    // Stopped, so every meter reads zero. A meter mid-decay is a different
    // picture on every run.
    await page.getByRole("button", { name: "Mixer", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await settleForScreenshot(page);

    await expect(page.getByRole("dialog")).toHaveScreenshot("chiptune-mixer.png", SHOT);
  });

  test("help panel", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await hideDevIndicator(page);
    await page.keyboard.press("Shift+?");
    await expect(page.getByRole("dialog")).toBeVisible();
    await settleForScreenshot(page);

    await expect(page.getByRole("dialog")).toHaveScreenshot("chiptune-help.png", SHOT);
  });
});

test.describe("Chiptune Studio Visual Regression - Export", () => {
  test("export page", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await expect(page.getByText("Blip Test", { exact: true }).first()).toBeVisible({ timeout: 30_000 });

    await gotoSettled(page, `/tools/chiptune-studio/export/?id=${BLIP_TEST_ID}`);
    await expect(page.getByLabel("Export format")).toBeVisible({ timeout: 30_000 });
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("chiptune-export.png", FULL_SHOT);
  });
});

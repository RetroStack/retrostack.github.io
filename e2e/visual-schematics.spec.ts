/**
 * Visual regression tests for the KiCad Viewer's library and the TRS-80 Model I system page, in
 * both themes.
 *
 * The viewer's canvases are left out. What they draw is pinned by the renderer's unit tests and
 * by `npm run schematics:compare-svg` against KiCad's own exports, and a screenshot of them would
 * flake on every font-hinting difference between machines.
 *
 * Baselines live in e2e/visual-schematics.spec.ts-snapshots/.
 */

import { test, expect, type Page } from "@playwright/test";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";

/** The library reads its files and the hosted index before its cards appear. */
test.describe.configure({ timeout: 90_000 });

const SHOT = { maxDiffPixelRatio: 0.02 } as const;
const FULL_SHOT = { ...SHOT, fullPage: true } as const;

/** Picks the theme before the page's own scripts read it, so nothing is shot mid-fade. */
async function useTheme(page: Page, theme: "dark" | "light") {
  await page.addInitScript((value) => localStorage.setItem("retrostack-theme", value), theme);
}

for (const theme of ["dark", "light"] as const) {
  test.describe(`KiCad Viewer Visual Regression - ${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await suppressFirstRunOverlays(page);
      await suppressStorageInfoToast(page);
      await useTheme(page, theme);
    });

    test("the library", async ({ page }) => {
      await gotoSettled(page, "/tools/schematics");
      // Built-in cards show no dates, so nothing on the page depends on when the run started.
      await expect(page.locator("main").getByRole("heading", { name: /^TRS-80 Model I/ })).toHaveCount(8, { timeout: 60_000 });
      await hideDevIndicator(page);
      await settleForScreenshot(page);

      await expect(page).toHaveScreenshot(`schematics-library-${theme}.png`, FULL_SHOT);
    });

    test("the TRS-80 Model I page", async ({ page }) => {
      await gotoSettled(page, "/systems/computers/trs80-model-i");
      await hideDevIndicator(page);
      await settleForScreenshot(page);

      await expect(page).toHaveScreenshot(`trs80-model-i-${theme}.png`, SHOT);
      await expect(page.getByRole("region", { name: "Schematics and PCBs" })).toHaveScreenshot(`trs80-model-i-boards-${theme}.png`, SHOT);
    });
  });
}

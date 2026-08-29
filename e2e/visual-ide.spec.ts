/**
 * Visual regression tests for the Assembly IDE and its satellite tools.
 *
 * Like the GAL baselines, these are recorded after the tools moved onto the
 * site layouts rather than before, so they capture the intended appearance
 * rather than the imported one being replaced. There was no visual coverage of
 * any of this before.
 *
 * Both themes are shot for the IDE itself. It is the hardest of the three tools
 * to theme — a third-party dock, an embedded editor with its own theme registry,
 * and emulator surfaces that must deliberately NOT follow the theme — so a
 * regression there is both the most likely and the least visible to a functional
 * test.
 *
 * Baselines live in e2e/visual-ide.spec.ts-snapshots/.
 */

import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";

/**
 * The IDE boots an emulator and loads Monaco from a self-hosted bundle, so the
 * 30s waits below need room to spare on the slower projects.
 */
test.describe.configure({ timeout: 90_000 });

const SHOT = { animations: "disabled", maxDiffPixelRatio: 0.02 } as const;
const FULL_SHOT = { ...SHOT, fullPage: true } as const;

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

/**
 * Pin the theme before the page loads.
 *
 * Through an init script rather than a class toggle after navigation: Monaco
 * and the dock both settle once on mount, and re-theming them mid-life makes
 * whether the repaint lands before the shot a matter of machine speed.
 */
async function useTheme(page: Page, theme: "dark" | "light") {
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
      document.documentElement.classList.remove("dark", "light");
      document.documentElement.classList.add(value);
    },
    ["retrostack-theme", theme] as const,
  );
}

/** Wait for Monaco to paint real source rather than its loading placeholder. */
async function waitForEditorPainted(page: Page) {
  await page.waitForSelector(".monaco-editor .view-line", { state: "visible", timeout: 30_000 });
}

test.describe("Assembly IDE Visual Regression", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`the IDE in the ${theme} theme`, async ({ page }) => {
      await useTheme(page, theme);
      await gotoSettled(page, "/tools/ide");
      await waitForEditorPainted(page);
      // The caret blinks, and a frozen animation still paints in whichever
      // phase it stopped at.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await hideDevIndicator(page);
      await settleForScreenshot(page, 1200);

      await expect(page).toHaveScreenshot(`ide-${theme}.png`, SHOT);
    });
  }
});

test.describe("IDE satellite tools Visual Regression", () => {
  const TOOLS = [
    { name: "assembly-converter", url: "/tools/assembly-converter", full: false },
    { name: "disassembler", url: "/tools/disassembler", full: false },
    { name: "tape-converter", url: "/tools/tape-converter", full: true },
    { name: "disk-converter", url: "/tools/disk-converter", full: true },
  ] as const;

  for (const tool of TOOLS) {
    test(`the ${tool.name}`, async ({ page }) => {
      await gotoSettled(page, tool.url);
      await hideDevIndicator(page);
      await settleForScreenshot(page);

      // The two source converters fill the viewport; the two file converters
      // are ordinary scrolling pages, so those are shot full-page.
      await expect(page).toHaveScreenshot(`${tool.name}.png`, tool.full ? FULL_SHOT : SHOT);
    });
  }
});

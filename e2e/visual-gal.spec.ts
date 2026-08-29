/**
 * Visual regression tests for the GAL Assembler.
 *
 * The tool was imported from a standalone app and kept its own chrome until
 * this stack put it inside `ToolLayout` and moved it onto the design tokens.
 * There were no baselines before, which meant the restyle had no safety net at
 * all — these are that record, taken after the move rather than before it, so
 * they capture the intended appearance rather than the one being replaced.
 *
 * The acceptance criterion this guards is a human judgement: the tool should
 * read as a sibling of the Character ROM Editor, not as a different product.
 * These tests do not make that judgement — they keep it true once made.
 *
 * Both themes are covered. Light mode is the reason `force-dark` came off this
 * tool, and a background that silently reverts to dark is exactly the kind of
 * regression a functional spec would not notice.
 *
 * Baselines live in e2e/visual-gal.spec.ts-snapshots/.
 */

import { test, expect } from "@playwright/test";
import { hideDevIndicator, settleForScreenshot } from "./support/settle";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gal } from "./support/importedTools";

/**
 * Monaco is fetched and initialised after the route renders, and the compile is
 * debounced behind it, so the default 30s assertion budget inside the helpers
 * needs room to spare on the slower projects.
 */
test.describe.configure({ timeout: 90_000 });

/**
 * `animations: "disabled"` is not optional here. The site header carries the
 * neon flicker, the compile status pulses, and Monaco blinks a caret — all three
 * land mid-cycle otherwise, which is what made the first recording of these
 * baselines fail on five of sixty-six projects.
 */
const SHOT = { animations: "disabled", maxDiffPixelRatio: 0.02 } as const;

test.beforeEach(async ({ page }) => {
  // The storage-info toast appears on a timer, so without this it drifts in and
  // out of shots depending on how fast the route compiled.
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

/**
 * Wait until Monaco has painted real source, not its loading placeholder.
 *
 * `waitForCompile` only says the compiler ran; the editor is fetched and
 * initialised separately, and on the slower projects it was still showing
 * "Loading..." when the shot was taken. A rendered `.view-line` is the first
 * point at which the pane holds its final pixels.
 */
async function waitForEditorPainted(page: import("@playwright/test").Page) {
  await page.waitForSelector(".monaco-editor .view-line", { state: "visible", timeout: 30_000 });
}

/**
 * Take focus off the editor.
 *
 * `CodeEditor` focuses Monaco on mount, so the caret sits in the source pane.
 * Freezing animations stops it blinking but leaves it painted in whichever
 * phase it was frozen at, which differs between runs.
 */
async function blurEditor(page: import("@playwright/test").Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/**
 * Pin the theme before the page loads.
 *
 * Applied through an init script rather than by toggling the class after
 * navigation. `useTheme` seeds itself from localStorage on mount, and Monaco
 * registers and applies its theme once when it initialises — flipping the class
 * afterwards makes the editor re-theme mid-life, and whether the repaint lands
 * before the shot varies by machine. That was half of what made the first
 * recording of these baselines unstable.
 */
async function useTheme(page: import("@playwright/test").Page, theme: "dark" | "light") {
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
      document.documentElement.classList.remove("dark", "light");
      document.documentElement.classList.add(value);
    },
    ["retrostack-theme", theme] as const,
  );
}


/**
 * Load the tool, wait for the first compile, and stop everything that moves.
 *
 * The compile status pulses while `isCompiling`, so a shot taken during the
 * debounce catches the animation mid-cycle and flakes.
 */
async function readyForShot(page: import("@playwright/test").Page) {
  await gal.goto(page);
  await gal.waitForCompile(page);
  await waitForEditorPainted(page);
  await blurEditor(page);
  await hideDevIndicator(page);
  await settleForScreenshot(page);
}

test.describe("GAL Assembler Visual Regression", () => {
  test("the assembler in the dark theme", async ({ page }) => {
    await useTheme(page, "dark");
    await gal.goto(page);
    await gal.waitForCompile(page);
    await waitForEditorPainted(page);
    await blurEditor(page);
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("gal-dark.png", SHOT);
  });

  test("the assembler in the light theme", async ({ page }) => {
    await useTheme(page, "light");
    await gal.goto(page);
    await gal.waitForCompile(page);
    await waitForEditorPainted(page);
    await blurEditor(page);
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    // The point of the whole restyle for this tool: the panels, the editor and
    // the site header all follow the theme together.
    await expect(page).toHaveScreenshot("gal-light.png", SHOT);
  });

  test("the pin table", async ({ page }) => {
    await readyForShot(page);
    await gal.openTab(page, "Pin Table");
    await settleForScreenshot(page);

    // Pin direction and type are colour-coded, and those colours moved onto the
    // status tokens — this is where that reads as right or wrong.
    await expect(page).toHaveScreenshot("gal-pin-table.png", SHOT);
  });

  test("the fuse table", async ({ page }) => {
    await readyForShot(page);
    await gal.openTab(page, "Fuse Table");
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("gal-fuse-table.png", SHOT);
  });

  test("the chip diagram", async ({ page }) => {
    await readyForShot(page);
    await gal.openTab(page, "Chip Diagram");
    await settleForScreenshot(page);

    // The diagram's own hex colours were deliberately left alone; this records
    // that they still sit legibly on the tokenised panel behind them.
    await expect(page).toHaveScreenshot("gal-chip-diagram.png", SHOT);
  });

  test("the chip internals", async ({ page }) => {
    await readyForShot(page);
    await gal.openTab(page, "Internals");
    await settleForScreenshot(page);

    await expect(page).toHaveScreenshot("gal-internals.png", SHOT);
  });
});

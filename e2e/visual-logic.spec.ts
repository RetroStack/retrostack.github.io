/**
 * Visual regression tests for the Logic Simulator.
 *
 * The last of the three imported tools to gain visual coverage, and the one
 * that most needed it: the simulator styles itself entirely through inline
 * `style` props and SVG attributes, so its restyle was a substitution of
 * hundreds of colour literals with no type checker and no class names to grep
 * for. These baselines are the record that the substitution landed where it was
 * meant to.
 *
 * Both themes are shot. The schematic sheet and its grid are the single most
 * visible thing in the tool, and a sheet that silently reverts to a dark
 * rectangle on a light page is exactly what a functional test cannot see.
 *
 * Baselines live in e2e/visual-logic.spec.ts-snapshots/.
 */

import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, hideDevIndicator, settleForScreenshot } from "./support/settle";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { logic } from "./support/importedTools";

test.describe.configure({ timeout: 90_000 });

const SHOT = { animations: "disabled", maxDiffPixelRatio: 0.02 } as const;

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

/** Pin the theme before the page loads, so nothing re-themes mid-life. */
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

test.describe("Logic Simulator Visual Regression", () => {
  for (const theme of ["dark", "light"] as const) {
    test(`the schematic editor in the ${theme} theme`, async ({ page }) => {
      await useTheme(page, theme);
      await logic.goto(page);
      await expect(logic.canvas(page)).toBeAttached();
      await hideDevIndicator(page);
      await settleForScreenshot(page);

      await expect(page).toHaveScreenshot(`logic-${theme}.png`, SHOT);
    });
  }

  test("the device showcase", async ({ page }) => {
    await gotoSettled(page, "/tools/logic/devices");
    await expect(page.getByText("Device Showcase").first()).toBeVisible({ timeout: 30_000 });
    await hideDevIndicator(page);
    await settleForScreenshot(page);

    // The device symbols keep their own colours by design; this records that
    // they still read against the tokenised sheet behind them.
    await expect(page).toHaveScreenshot("logic-devices.png", SHOT);
  });
});

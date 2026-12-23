import { expect, test } from "@playwright/test";
import { suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled } from "./support/settle";
import { schematicCanvas } from "./support/schematics";
import { chromiumOnly } from "./support/projects";

/**
 * The TRS-80 Model I system page: its sections, its board cards into the KiCad Viewer, and the
 * links off the site. Its content is data with unit tests; this is the page as it renders.
 */

const PAGE = "/systems/computers/trs80-model-i";

test.beforeEach(async ({ page }) => {
  await suppressStorageInfoToast(page);
});

test.describe("the TRS-80 Model I page", () => {
  test("shows each of its sections", async ({ page }) => {
    await gotoSettled(page, PAGE);
    await expect(page.getByRole("heading", { level: 1, name: "TRS-80 Model I" })).toBeVisible();
    for (const section of ["At a glance", "Memory and I/O map", "Inside the machine", "Board revisions", "Schematics and PCBs", "Links", "Credits"]) {
      await expect(page.getByRole("region", { name: section })).toBeVisible();
    }
    await expect(page.getByRole("region", { name: "Schematics and PCBs" }).getByRole("article")).toHaveCount(9);
  });

  test("opens a board in the KiCad Viewer from its card", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");
    await gotoSettled(page, PAGE);
    await page.getByRole("link", { name: "Open in the KiCad Viewer: TRS-80 Model I Rev G" }).click();
    await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-g-e1\/?$/);
    await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });
  });

  test("opens every link off the site in a new tab, without an opener", async ({ page }, testInfo) => {
    chromiumOnly(testInfo, "one project is enough");
    await gotoSettled(page, PAGE);
    const external = await page.locator('main a[href^="https://"]').all();
    expect(external.length).toBeGreaterThan(40);
    for (const link of external) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  test("fits the window without scrolling sideways", async ({ page }) => {
    await gotoSettled(page, PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

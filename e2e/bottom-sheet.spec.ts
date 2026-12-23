import { expect, test } from "@playwright/test";
import { openCharacterSet, openFirstCharacterSet } from "./support/characterEditor";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { chromiumOnly } from "./support/projects";

/**
 * The bottom sheet a tool's sidebars open in on a phone.
 *
 * Its content is told to take what is left of the sheet's height and scroll.
 * The sheet was not a flex container, so the content was as tall as it liked:
 * it ran off the bottom of the screen, and nothing scrolled. Whatever a long
 * sidebar had below the fold could not be reached at all.
 */
test.use({ viewport: { width: 390, height: 844 } });

/** A bundled set of 256 characters, whose grid is several times the height of its sheet. */
const LONG_SET_ID = "apple-ii-chargenlcpbm-chargen";

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "One phone-sized viewport is the case; the device projects bring their own sizes");
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

test("a sidebar longer than its sheet scrolls to its last row", async ({ page }) => {
  // A set of 256 characters: many more rows than a sheet of 60% of the screen shows.
  await openCharacterSet(page, LONG_SET_ID);
  await page.getByRole("button", { name: "Open Characters" }).click();
  const sheet = page.getByRole("dialog", { name: "Characters" });
  await expect(sheet).toBeVisible();

  // What holds the sidebar: it ends where the screen does, and what does not fit scrolls inside it.
  const content = sheet.locator(":scope > div").last();
  const measured = await content.evaluate((node) => ({
    bottom: node.getBoundingClientRect().bottom,
    scrolls: node.scrollHeight > node.clientHeight + 1,
  }));
  expect(measured.bottom).toBeLessThanOrEqual(844 + 1);
  expect(measured.scrolls).toBe(true);

  // And so the last character of the set can be brought on screen.
  const last = sheet.getByRole("option").last();
  await last.scrollIntoViewIfNeeded();
  const box = await last.boundingBox();
  expect(box, "the last character has a place on screen").not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
});

test("the sheet has a button to close it, and hands the focus back", async ({ page }) => {
  await openFirstCharacterSet(page);
  const opener = page.getByRole("button", { name: "Open Characters" });
  await opener.click();
  const sheet = page.getByRole("dialog", { name: "Characters" });
  await expect(sheet).toBeVisible();
  // The focus is in the sheet, where Tab keeps it.
  await expect.poll(() => sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);

  await sheet.getByRole("button", { name: "Close Characters" }).click();

  await expect(page.getByRole("dialog", { name: "Characters" })).toHaveCount(0);
  await expect(opener).toBeFocused();
});

import { test, expect } from "@playwright/test";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import { gotoSettled } from "./support/settle";

/**
 * A tab that another tab has left behind.
 *
 * When a tab on a newer release upgrades the shared database, every older tab
 * has its connection closed under it and can no longer save. The unit tests
 * cover the signal; this covers what the user sees, against the browser's own
 * versionchange event.
 */

/** What a tab on the next release does first: open the shared database one version up. */
async function upgradeFromAnotherRelease(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const probe = indexedDB.open("retrostack-web");
        probe.onerror = () => reject(probe.error);
        probe.onsuccess = () => {
          const { version } = probe.result;
          probe.result.close();
          const newer = indexedDB.open("retrostack-web", version + 1);
          newer.onerror = () => reject(newer.error);
          newer.onsuccess = () => {
            newer.result.close();
            resolve();
          };
        };
      }),
  );
}

test.describe("a tab left behind by a newer release", () => {
  test("says why saving stopped, and keeps saying it until the page is reloaded", async ({ page }) => {
    await suppressFirstRunOverlays(page);
    await gotoSettled(page, "/tools/character-rom-editor");
    // Filtered by its text: the framework keeps an alert region of its own on every page.
    const banner = page.getByRole("alert").filter({ hasText: "RetroStack was updated in another tab" });
    await expect(banner).toHaveCount(0);

    await upgradeFromAnotherRelease(page);

    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Reload this tab to keep saving.");
    await expect(banner.getByRole("button", { name: "Reload Page" })).toBeVisible();
    // Not the dialog that offers to delete data: nothing is wrong with the database.
    await expect(page.getByRole("dialog", { name: /Database Error/ })).toHaveCount(0);
  });
});

import { test, expect } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";

/**
 * Small Chiptune and binary-editor defects.
 *
 * The pure-function half of this group — the shared page's checksum, the
 * validator's dropped `tracks` field, the export filename — is covered by unit
 * tests next to the code. What is here is the half that only exists on screen.
 */

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/** Create a blank document through the add wizard, and land back in the library. */
async function createDocument(page: import("@playwright/test").Page, name: string): Promise<void> {
  await gotoSettled(page, "/tools/binary-rom-editor/add");
  await page.getByLabel("Name").first().fill(name);
  await page.getByRole("button", { name: /^Next/ }).click();
  await settle(page);
  await page.locator("button", { hasText: /blank|empty/i }).first().click();
  await settle(page);
  await page.getByRole("button", { name: /^Next/ }).click();
  await settle(page);
  await page.getByRole("button", { name: /Create & Edit/ }).click();
  await expect.poll(() => page.url(), { timeout: 20_000 }).toMatch(/[?&]id=/);
}

test.describe("binary editor: a new file's size", () => {
  test("says why a size is refused instead of snapping back", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gotoSettled(page, "/tools/binary-rom-editor/add");

    // The size field is on step 3, and only for a blank document: step 1 names
    // it, step 2 picks where the bytes come from.
    await page.getByLabel("Name").first().fill("size-probe");
    await page.getByRole("button", { name: /^Next/ }).click();
    await settle(page);
    await page.locator("button", { hasText: /blank|empty/i }).first().click();
    await settle(page);
    await page.getByRole("button", { name: /^Next/ }).click();
    await settle(page);

    const size = page.locator("#fileSize");
    await expect(size).toBeVisible();
    await expect(size).toHaveValue("4096");

    // Typing 0 or 99999999 used to leave `fileSize` at whatever it had been and
    // snap the field back to it with no message — so the user got a 4096-byte
    // file after asking for something else, and nothing said why.
    await size.fill("0");
    await settle(page);
    await expect(size).toHaveValue("0");
    await expect(page.getByText(/at least 1 byte/i)).toBeVisible();

    await size.fill("99999999");
    await settle(page);
    await expect(size).toHaveValue("99999999");
    await expect(page.getByText(/at most .* bytes/i)).toBeVisible();

    // A size it will take clears the complaint.
    await size.fill("2048");
    await settle(page);
    await expect(page.getByText(/at least 1 byte|at most/i)).toHaveCount(0);
  });
});

test.describe("binary editor: a search that matches nothing", () => {
  test("says so rather than leaving a blank region", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    // Seeded first: the filter bar does not render on an empty library, so
    // without a document this would pass for the wrong reason.
    await createDocument(page, "filter-probe");
    await gotoSettled(page, "/tools/binary-rom-editor");

    const search = page.getByPlaceholder(/search/i).first();
    await expect(search).toBeVisible();

    await search.fill("zzzz-nothing-matches-this-zzzz");
    await settle(page);

    // The grid is told not to draw an empty card, and the page's empty state
    // only renders when the library itself is empty — so this was a blank region
    // under a filter bar still reporting the unfiltered total.
    await expect(page.getByText(/no documents match/i)).toBeVisible();
    // And it says how many are being hidden, so the filter bar's unfiltered
    // total is not the only number on screen.
    await expect(page.getByText(/document(s)? in the library/i)).toBeVisible();

    // Clearing the search brings them back — the filter bar's own control, which
    // is why this state does not offer a second copy of it.
    await search.fill("");
    await settle(page);
    await expect(page.getByText(/no documents match/i)).toHaveCount(0);
  });
});

test.describe("binary editor: the import route's size cap", () => {
  test("refuses a file the other entry points would refuse", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gotoSettled(page, "/tools/binary-rom-editor/import");

    // 17MB, one past the 16MB cap the landing page and the compare view both
    // enforce. This route had no check at all, so the identical file was
    // accepted here and refused there.
    const tooBig = Buffer.alloc(17 * 1024 * 1024);
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name: "huge.bin", mimeType: "application/octet-stream", buffer: tooBig });
    await settle(page);

    await expect(page.getByText(/too large/i)).toBeVisible({ timeout: 20_000 });
  });
});

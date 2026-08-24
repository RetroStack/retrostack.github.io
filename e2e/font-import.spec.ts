import { test, expect } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { join } from "node:path";

/**
 * E2E coverage for the font import wizard.
 *
 * Font parsing runs in a Web Worker that loads opentype.js, a path no unit
 * test can exercise under jsdom. Uploading the bundled TrueType fixture and
 * waiting for the rendered preview is the one check that the worker, the
 * library and the wizard wiring still agree.
 */

const FIXTURE = join(__dirname, "..", "test-fixtures", "OpenDyslexic3-Regular.ttf");

test.describe("Character Editor - Font Import", () => {
  test.beforeEach(async ({ page }) => {
    await gotoSettled(page, "/tools/character-rom-editor/import/font");
  });

  test("parses an uploaded TrueType font and previews its glyphs", async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles(FIXTURE);

    // The preview summary only appears once the worker has rendered every glyph
    // of the default printable-ASCII range.
    const summary = page.getByText(/\d+ glyphs, \d+ missing/);
    await expect(summary).toBeVisible({ timeout: 30000 });

    const [imported] = (await summary.innerText()).match(/\d+/g) ?? [];
    expect(Number(imported)).toBeGreaterThan(0);

    // A successful parse is what unlocks the next wizard step.
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });

  test("rejects a file that is not a font", async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({
      name: "not-a-font.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([0, 1, 2, 3]),
    });

    await expect(page.getByText(/invalid file type/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  });
});

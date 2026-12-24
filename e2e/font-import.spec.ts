import { test, expect } from "@playwright/test";
import { gotoSettled } from "./support/settle";
import { join } from "node:path";

/**
 * E2E coverage for the font import wizard.
 *
 * Font parsing runs in a Web Worker that loads opentype.js, a path no unit
 * test can exercise under jsdom. Uploading the bundled TrueType fixture and
 * waiting for the rendered preview is the one check that the worker, the
 * library and the wizard wiring still agree. The same font packed as WOFF2
 * checks the decoder chunk the worker fetches for that format.
 */

const FIXTURE = join(process.cwd(), "test-fixtures", "character-editor", "OpenDyslexic3-Regular.ttf");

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

  test("reads a WOFF2 font to the same glyphs as the font it was packed from", async ({ page }) => {
    // The Brotli decoder is a chunk of its own that the worker fetches for a WOFF2 file: only a browser shows it arrives.
    const input = page.locator('input[type="file"]');
    const summary = page.getByText(/\d+ glyphs, \d+ missing/);

    await input.setInputFiles(FIXTURE);
    await expect(summary).toBeVisible({ timeout: 30000 });
    const plain = await summary.innerText();

    await page.getByRole("button", { name: "Change" }).click();
    await input.setInputFiles(FIXTURE.replace(/\.ttf$/, ".woff2"));
    await expect(page.getByText("OpenDyslexic3-Regular.woff2")).toBeVisible({ timeout: 30000 });
    await expect(summary).toBeVisible({ timeout: 30000 });
    expect(await summary.innerText()).toBe(plain);
    await expect(page.getByText(/external decompressor|could not be read/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });

  test("says a font file that holds no font could not be read", async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({
      name: "empty.ttf",
      mimeType: "font/ttf",
      buffer: Buffer.from("These are just words, at some length, and no font at all."),
    });

    await expect(page.getByText("This font file could not be read.")).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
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

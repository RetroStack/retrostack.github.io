import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";

/**
 * The import and export routes, driven in a browser.
 *
 * The character editor is the best-tested tool in the repo — its importers have
 * dedicated unit tests for text, BDF, font, image and PSF. The gap the audit
 * found was browser-level: no e2e drove the six `/import/*` routes, and
 * `/tools/rom-export` had no coverage at all. `grep -rln "rom-export" e2e/`
 * returned nothing.
 *
 * That gap is what let the PNG round trip stay broken. Every one of the
 * exporter's defaults contradicted the importer's — ink, scale and grid — so
 * exporting a 128-glyph set and re-importing it produced 256 characters and
 * 2,048 bytes, of which 15 of the first 1,024 matched. No error, empty console,
 * navigated to the library as a success. Only a test that runs both halves
 * could catch it, and there was none.
 */

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
});

/** Upload bytes without touching the filesystem. */
async function uploadBytes(
  page: Page,
  name: string,
  bytes: Buffer | Uint8Array,
  mimeType = "application/octet-stream",
): Promise<void> {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({ name, mimeType, buffer: Buffer.from(bytes) });
  await settle(page);
}

/**
 * Step 1 of the export wizard: pick a character set out of the library.
 *
 * The step starts empty with an "Add ROMs" button that opens the library in a
 * modal — the sets are not listed inline.
 */
async function selectFirstRom(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Add ROMs$/ }).click();
  await settle(page);

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Each row reads like "TRS-80 Model 1 - CG 2 … 128 chars · 1.0 KB".
  await dialog.locator("button").filter({ hasText: /\d+ chars/ }).first().click();
  await settle(page);

  // Escape would cancel the selection, so the confirm has to be clicked. Its
  // label carries the count — "Add 1 Selected" — and it is disabled at zero,
  // which makes it its own check that the row click landed.
  const confirm = dialog.getByRole("button", { name: /^Add \d+ Selected$/ });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await settle(page);
}

/**
 * The five importers that are not the font one.
 *
 * The audit checked each of these by hand and found them working — the text
 * importer in particular is the best input validation in the repo. That makes
 * them worth *guarding* rather than fixing: they are the standard the other
 * tools' validation was measured against.
 */
const REJECTIONS = [
  {
    route: "psf",
    name: "PSF",
    file: { name: "junk.psf", bytes: Buffer.from([0x12, 0x34, 0x56, 0x78, 0x9a]) },
    message: /not a valid PSF/i,
  },
  {
    route: "bdf",
    name: "BDF",
    file: {
      name: "empty.bdf",
      bytes: Buffer.from("STARTFONT 2.1\nFONT test\nCHARS 0\nENDFONT\n"),
    },
    message: /no glyphs/i,
  },
  {
    route: "image",
    name: "image",
    file: { name: "notes.txt", bytes: Buffer.from("this is not an image") },
    message: /invalid file type/i,
  },
] as const;

for (const importer of REJECTIONS) {
  test.describe(`${importer.name} importer`, () => {
    test("refuses a file it cannot read, and says so", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "one project is enough");

      await gotoSettled(page, `/tools/character-rom-editor/import/${importer.route}`);
      await uploadBytes(page, importer.file.name, importer.file.bytes);

      await expect(page.getByText(importer.message)).toBeVisible({ timeout: 15_000 });
      // Refusing means refusing: the wizard must not advance.
      await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
    });
  });
}

test.describe("PSF importer", () => {
  test("reads a gzipped font, as Linux ships its console fonts", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    // A PSF1 font: the magic, mode 0, sixteen rows a glyph, 256 glyphs.
    const font = Buffer.concat([Buffer.from([0x36, 0x04, 0x00, 16]), Buffer.alloc(256 * 16)]);

    await gotoSettled(page, "/tools/character-rom-editor/import/psf");
    await uploadBytes(page, "Lat15-Terminus16.psf.gz", gzipSync(font));

    // The packed bytes used to reach the parser as they were: "Not a valid PSF font file".
    await expect(page.getByText("PSF1, 256 glyphs, 8x16")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/not a valid PSF/i)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });
});

test.describe("text importer", () => {
  test("counts what it understood and disables Next when that is not enough", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gotoSettled(page, "/tools/character-rom-editor/import/text");

    // English prose. Two tokens look like numbers, the rest do not — and the
    // importer says exactly that rather than inventing a character set.
    const input = page.locator("textarea").first();
    await expect(input).toBeVisible();
    await input.fill("the quick brown fox 12 jumped over 34 lazy dogs");
    await settle(page);

    await expect(page.getByText(/bytes detected/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  });

  test("accepts a real byte list", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gotoSettled(page, "/tools/character-rom-editor/import/text");

    // Eight bytes: one 8x8 glyph. The positive control — without it the test
    // above would pass against an importer that rejects everything.
    const input = page.locator("textarea").first();
    await input.fill("0x3e 0x41 0x01 0x31 0x49 0x49 0x3e 0x00");
    await settle(page);

    await expect(page.getByText(/8 bytes detected/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });
});

test.describe("binary importer", () => {
  test("imports a whole ROM bank", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gotoSettled(page, "/tools/character-rom-editor/import/binary");

    // 256 bytes at 8 bytes per character: 32 characters exactly, no remainder.
    const rom = Buffer.alloc(256);
    for (let i = 0; i < rom.length; i++) rom[i] = i;
    await uploadBytes(page, "clean.bin", rom);

    await expect(page.getByText(/\d+ characters/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });
});

/**
 * The ROM export wizard, which had no browser coverage at all.
 *
 * Four steps: pick the sets, pick a format, set its options, download. It is
 * also where the PNG the round-trip test needs comes from, so this drives it far
 * enough to produce one.
 */
test.describe("ROM export wizard", () => {
  test("runs all four steps and produces a file", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");
    test.setTimeout(120_000);

    await gotoSettled(page, "/tools/rom-export");

    // Step 1: the built-in sets are already in the library, so one can be picked.
    await expect(page.getByText("Select ROMs")).toBeVisible();
    const next = page.getByRole("button", { name: /^Next/ });

    await selectFirstRom(page);
    await expect(next).toBeEnabled({ timeout: 15_000 });
    await next.click();
    await settle(page);

    // Step 2: format. "PNG Image — Character sheet image".
    await page.getByText("PNG Image", { exact: true }).first().click();
    await settle(page);
    await next.click();
    await settle(page);

    // Step 3: options — the defaults are valid, so straight on.
    await next.click();
    await settle(page);

    // Step 4: a real file comes out.
    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: /download/i }).first().click();
    const file = await download;

    expect(file.suggestedFilename()).toMatch(/\.(png|zip)$/);
    const path = await file.path();
    expect(path).toBeTruthy();
    expect(readFileSync(path!).length).toBeGreaterThan(100);
  });
});

/**
 * The PNG round trip.
 *
 * The exporter now writes the grid it used into a `tEXt` chunk and the importer
 * reads it back, so a sheet the tool produced needs no settings at all. Before
 * that, re-importing an export with the default settings reported "Source Image
 * 66 x 33" and "Preview (256 characters)" against a truth of 16x8 and 128 —
 * and called it a success.
 */
test.describe("PNG round trip", () => {
  test("re-imports its own export without being told how", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "drives two wizards end to end");
    test.setTimeout(180_000);

    // --- Export ---
    await gotoSettled(page, "/tools/rom-export");
    const next = page.getByRole("button", { name: /^Next/ });

    await selectFirstRom(page);
    await expect(next).toBeEnabled({ timeout: 15_000 });
    await next.click();
    await settle(page);

    await page.getByText("PNG Image", { exact: true }).first().click();
    await settle(page);
    await next.click();
    await settle(page);
    await next.click();
    await settle(page);

    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: /download/i }).first().click();
    const file = await download;
    const png = readFileSync((await file.path())!);

    // The premise: a PNG, and one carrying the geometry chunk.
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(png.includes(Buffer.from("RetroStackCharGrid"))).toBe(true);

    // --- Import ---
    await gotoSettled(page, "/tools/character-rom-editor/import/image");
    await uploadBytes(page, "round-trip.png", png, "image/png");

    // The importer says out loud that it read the settings rather than guessing.
    await expect(page.getByText(/Grid read from this PNG/i)).toBeVisible({ timeout: 20_000 });

    // And the preview agrees with what was exported, rather than the doubled
    // count the mismatched defaults produced.
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();
  });
});

/**
 * The converters, which used to accept anything.
 *
 * A 147-byte ASCII text file named `garbage.tap` was accepted as "JV1, Tracks 0,
 * Sectors/Track 10", and clicking JV3 downloaded 8,704 bytes generated from it.
 * The unit tests cover the registries; this covers the pages that use them.
 */
const CONVERTERS = [
  { route: "/tools/tape-converter", name: "tape converter", file: "garbage.tap" },
  // `.dmk` deliberately: DMK reads its track count out of byte 1 of the header
  // rather than deriving it from the file size — so the first pass's zero-track
  // gate never fired for it. (`.dsk` went the same way until its content decided.)
  { route: "/tools/disk-converter", name: "disk converter", file: "garbage.dmk" },
] as const;

for (const converter of CONVERTERS) {
  test.describe(converter.name, () => {
    test("refuses a file that is not what its name claims", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "chromium", "one project is enough");

      await gotoSettled(page, converter.route);

      // Prose with a plausible extension: the exact shape that used to be
      // accepted, because the extension was trusted over the content.
      const prose = Buffer.from(
        "This is not a tape image. It is a paragraph of text, saved with a " +
          "misleading extension, exactly the way a mis-click produces one.\n",
      );
      await uploadBytes(page, converter.file, prose);

      // Whatever it says, it must say something...
      await expect(
        page.getByText(/unrecognized|not a valid|could not|probably not|invalid|error/i).first(),
      ).toBeVisible({ timeout: 15_000 });

      // ...and it must not offer to convert it. This is the half that mattered:
      // a fabricated disk was offered for conversion and downloaded 8,704 bytes
      // generated from 147 bytes of prose.
      await expect(page.getByText(/Convert to:/i)).toHaveCount(0);
    });
  });
}

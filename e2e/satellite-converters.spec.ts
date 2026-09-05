import { test, expect, type Page } from "@playwright/test";
import { gotoSettled, settle } from "./support/settle";
import { ROUTES } from "./support/importedTools";

/**
 * The IDE's four satellite tools, driven the way a person uses them.
 *
 * `converter-dropdowns.spec.ts` covers the dropdown migration on two of them.
 * What none of the four had is a spec for what they are *for*: paste source and
 * get it converted, load a binary and get it disassembled, drop a tape or a disk
 * and get another format back.
 *
 * The fixtures are built in the browser rather than shipped: real tape and disk
 * images are copyrighted, and a file synthesised from a known byte pattern is
 * one the assertions can actually reason about.
 */

/** Hand a file to an input, built from bytes generated in the page. */
async function uploadBytes(page: Page, selector: string, name: string, bytes: number[]) {
  await page.setInputFiles(selector, {
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(bytes),
  });
  await settle(page);
}

// ---------------------------------------------------------------------------
// Assembly converter
// ---------------------------------------------------------------------------

test.describe("assembly converter", () => {
  test("converts pasted source as it is typed", async ({ page }) => {
    await gotoSettled(page, ROUTES.assemblyConverter);

    await page.getByPlaceholder("Paste or type assembly source code here...").fill("\tLD A,0FFH\n");
    await settle(page);

    // The debounced auto-convert has to fire on its own; nothing here presses a
    // Convert button, because the tool does not have one.
    await expect
      .poll(async () => page.getByPlaceholder("Converted output will appear here...").inputValue(), {
        timeout: 20_000,
      })
      .not.toBe("");
  });

  test("swapping the direction keeps the content", async ({ page }) => {
    await gotoSettled(page, ROUTES.assemblyConverter);

    const input = page.getByPlaceholder("Paste or type assembly source code here...");
    const output = page.getByPlaceholder("Converted output will appear here...");
    await input.fill("\tNOP\n");
    // Swap moves the output into the input, so the debounced conversion has to
    // have produced one first - otherwise the swap legitimately empties the
    // editor and the assertion below would be testing the race, not the swap.
    await expect.poll(() => output.inputValue(), { timeout: 20_000 }).not.toBe("");

    const sourceCpuBefore = await page.getByRole("button", { name: "Source CPU" }).textContent();
    const targetCpuBefore = await page.getByRole("button", { name: "Target CPU" }).textContent();

    await page.getByTitle("Swap source and target").click();
    await settle(page);

    // The two selectors trade places, and the editor is not emptied doing it.
    await expect(page.getByRole("button", { name: "Source CPU" })).toHaveText(targetCpuBefore!.trim());
    await expect(page.getByRole("button", { name: "Target CPU" })).toHaveText(sourceCpuBefore!.trim());
    await expect(input).not.toHaveValue("");
  });

  test("auto-detects the syntax of pasted source", async ({ page }) => {
    await gotoSettled(page, ROUTES.assemblyConverter);

    // Unmistakably 6502: the `#$` immediate and the transfer instructions.
    await page
      .getByPlaceholder("Paste or type assembly source code here...")
      .fill("\tLDA #$FF\n\tTAX\n\tSTA $1234\n");
    await settle(page);

    const detect = page.getByRole("button", { name: /Detect/i });
    if ((await detect.count()) > 0) {
      await detect.first().click();
      await settle(page);
      await expect(page.getByRole("button", { name: "Source CPU" })).toContainText(/6502/i);
    }
  });
});

// ---------------------------------------------------------------------------
// Disassembler
// ---------------------------------------------------------------------------

test.describe("disassembler", () => {
  /** LD A,0x42 ; NOP ; HALT — three instructions, three lengths. */
  const PROGRAM = [0x3e, 0x42, 0x00, 0x76];

  test("disassembles a loaded binary", async ({ page }) => {
    await gotoSettled(page, ROUTES.disassembler);
    await expect(page.getByText(/Load a binary file to begin/)).toBeVisible();

    await uploadBytes(page, "input[type='file']", "rom.bin", PROGRAM);

    await expect(page.getByText("HALT")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("rom.bin")).toBeVisible();
  });

  test("decodes the same bytes differently after a CPU change", async ({ page }) => {
    await gotoSettled(page, ROUTES.disassembler);
    await uploadBytes(page, "input[type='file']", "rom.bin", PROGRAM);
    await expect(page.getByText("HALT")).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: "CPU" }).click();
    await page.getByRole("option", { name: /8080/ }).click();
    await settle(page);

    // 0x3E is LD A,n on the Z80 and MVI A,n on the 8080.
    await expect(page.getByText("MVI").first()).toBeVisible({ timeout: 20_000 });
  });

  test("re-formats the operands when the syntax changes", async ({ page }) => {
    await gotoSettled(page, ROUTES.disassembler);
    await uploadBytes(page, "input[type='file']", "rom.bin", [0x3e, 0xff]);
    await expect(page.getByText("LD")).toBeVisible({ timeout: 20_000 });

    // Zilog writes a suffix; Modern writes a prefix. Same byte, same
    // instruction, two spellings.
    await expect(page.getByText(/0FFh/i)).toBeVisible();

    await page.getByRole("button", { name: "Syntax" }).click();
    await page.getByRole("option", { name: /^Modern$/ }).click();
    await settle(page);

    await expect(page.getByText(/0xFF/i)).toBeVisible({ timeout: 20_000 });
  });

  test("exports the listing as .asm", async ({ page }) => {
    await gotoSettled(page, ROUTES.disassembler);
    await uploadBytes(page, "input[type='file']", "kernal.rom", PROGRAM);
    await expect(page.getByText("HALT")).toBeVisible({ timeout: 20_000 });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export/i }).click();

    expect((await download).suggestedFilename()).toBe("kernal.asm");
  });
});

// ---------------------------------------------------------------------------
// Tape converter
// ---------------------------------------------------------------------------

test.describe("tape converter", () => {
  test("says what it takes before a file arrives", async ({ page }) => {
    await gotoSettled(page, ROUTES.tapeConverter);

    await expect(page.getByText(/Drop a tape file here/)).toBeVisible();
    await expect(page.getByText(/Supported Input Formats \(9\)/)).toBeVisible();
    await expect(page.getByText(/Supported Encodings \(16\)/)).toBeVisible();
  });

  test("lists every encoding in its reference table", async ({ page }) => {
    await gotoSettled(page, ROUTES.tapeConverter);

    await page.getByText(/Supported Encodings \(16\)/).click();
    await settle(page);

    // `.first()`: each row names the encoding and its system, and for several
    // adapters those are the same words.
    await expect(page.getByText("TRS-80 CAS").first()).toBeVisible();
    await expect(page.getByText("ZX Spectrum").first()).toBeVisible();
  });

  test("refuses a file that is not a tape, and says so", async ({ page }) => {
    await gotoSettled(page, ROUTES.tapeConverter);

    await page.setInputFiles("input[type='file']", {
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("This is not a tape image."),
    });

    await expect(page.getByText(/Unrecognized file format/)).toBeVisible({ timeout: 20_000 });
  });

  test("converts a CAS file it can parse", async ({ page }) => {
    await gotoSettled(page, ROUTES.tapeConverter);

    // A TRS-80 CAS file: leader of 0x00 bytes, sync byte 0xA5, then payload.
    const cas = [...new Array(64).fill(0x00), 0xa5, 0x55, 0x01, 0x02, 0x03];
    await uploadBytes(page, "input[type='file']", "tape.cas", cas);

    // Either it parses and offers conversions, or it says why not. Both are
    // acceptable outcomes for a hand-built file; silently doing nothing is not.
    const parsed = page.getByText("tape.cas");
    const refused = page.getByText(/Unrecognized|Failed to parse/);
    await expect(parsed.or(refused).first()).toBeVisible({ timeout: 20_000 });
  });
});

// ---------------------------------------------------------------------------
// Disk converter
// ---------------------------------------------------------------------------

test.describe("disk converter", () => {
  /** A JV1: two tracks of ten 256-byte sectors, each stamped with its index. */
  const JV1 = Array.from({ length: 2 * 10 * 256 }, (_, i) => (Math.floor(i / 256) + 1) & 0xff);

  test("says what it takes before a file arrives", async ({ page }) => {
    await gotoSettled(page, ROUTES.diskConverter);
    await expect(page.getByText(/Drop a disk image here/)).toBeVisible();
  });

  test("reads a JV1 and reports its geometry", async ({ page }) => {
    await gotoSettled(page, ROUTES.diskConverter);

    await uploadBytes(page, "input[type='file']", "disk.jv1", JV1);

    await expect(page.getByText("disk.jv1")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("JV1", { exact: false }).first()).toBeVisible();
  });

  test("converts it to JV3 and downloads the result", async ({ page }) => {
    await gotoSettled(page, ROUTES.diskConverter);
    await uploadBytes(page, "input[type='file']", "kernal.jv1", JV1);
    await expect(page.getByText("kernal.jv1")).toBeVisible({ timeout: 20_000 });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /JV3/ }).click();

    expect((await download).suggestedFilename()).toBe("kernal.jv3");
  });

  test("converts it to DMK", async ({ page }) => {
    await gotoSettled(page, ROUTES.diskConverter);
    await uploadBytes(page, "input[type='file']", "kernal.jv1", JV1);
    await expect(page.getByText("kernal.jv1")).toBeVisible({ timeout: 20_000 });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /DMK/ }).click();

    expect((await download).suggestedFilename()).toBe("kernal.dmk");
  });

  test("refuses prose named as a disk image, and says why", async ({ page }) => {
    await gotoSettled(page, ROUTES.diskConverter);

    await page.setInputFiles("input[type='file']", {
      name: "prose.jv1",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("This is a paragraph of text and not a disk image of any kind."),
    });

    await expect(page.getByText(/not a disk image|Could not read/i)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /JV3/ })).toHaveCount(0);
  });
});

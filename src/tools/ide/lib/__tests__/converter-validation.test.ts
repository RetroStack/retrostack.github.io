/**
 * The converters fabricated output from files that were not disks or tapes.
 *
 * Both took an arbitrary file, found something willing to parse it, and
 * reported a confident-looking result. The disk converter accepted a 147-byte
 * ASCII text file named `garbage.tap` as "JV1, Tracks 0, Sectors/Track 10", and
 * clicking JV3 downloaded 8,704 bytes generated from those 147 bytes of text.
 * The tape converter reported the same file as "TAP (Commodore), 127
 * transitions" despite it lacking the `C64-TAPE-RAW` signature that the format
 * defines and already checks for.
 *
 * The permissiveness itself is load-bearing further down: several formats are
 * headerless, so the emulator's own floppy and cassette paths can only
 * recognise them by elimination. The strictness belongs at the converter layer,
 * which is being handed a file by a user rather than mounting one the user has
 * already chosen.
 */
import { detectAndParse as detectDisk } from "@/tools/ide/lib/disk-converter/convert";
import { detectAndParse as detectTape } from "@/tools/ide/lib/tape-converter/convert";
import { diskFormatRegistry } from "@/tools/ide/lib/core/emulator/disk/disk-format-registry";
import { ACCEPTED_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";

/** The audit's file: 147 bytes of prose, nothing like a disk or a tape. */
function textFile(): Uint8Array {
  const text =
    "This is a plain text file. It is not a disk image and it is not a tape. " +
    "It exists to check that the converters say so rather than inventing a result.";
  return new TextEncoder().encode(text.slice(0, 147));
}

describe("disk converter input validation", () => {
  it("refuses a text file named like a disk", () => {
    const result = detectDisk(textFile(), "garbage.jv1");

    expect("error" in result).toBe(true);
  });

  it("refuses a text file with an extension no format claims", () => {
    const result = detectDisk(textFile(), "garbage.tap");

    expect("error" in result).toBe(true);
  });

  it("says what it does support", () => {
    const result = detectDisk(textFile(), "garbage.tap");

    expect("error" in result && result.error).toMatch(/JV1|JV3|DMK/);
  });

  it.each(["garbage.dmk", "garbage.dsk"])("refuses a text file named %s", (filename) => {
    // The gap the first pass left. DMK does not compute its track count from
    // the file size, it reads it out of byte 1 of the header — so the zero-track
    // gate never fired: 81 bytes beginning "This is..." reported 104 tracks,
    // because 'h' is 104, and the page offered to convert it to JV1 and JV3.
    const result = detectDisk(textFile(), filename);

    expect("error" in result).toBe(true);
    expect("error" in result && result.error).toMatch(/probably not a disk image/);
  });

  it("gives both sizes their unit when a file claims more than it holds", () => {
    // "…which needs 266240 bytes — the file is 81." left the second number bare.
    const result = detectDisk(textFile(), "garbage.dmk");

    expect("error" in result && result.error).toMatch(/needs \d+ bytes — the file is \d+ bytes\./);
  });

  it("still reads a real disk image", () => {
    // The positive control. Without it the tests above pass by refusing
    // everything, which would be a different bug of the same size.
    const jv1 = new Uint8Array(2 * 10 * 256);
    for (let i = 0; i < jv1.length; i++) jv1[i] = i & 0xff;

    const result = detectDisk(jv1, "real.jv1");

    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.formatId).toBe("jv1");
    expect(result.info.tracks).toBeGreaterThan(0);
  });
});

describe("the emulator keeps its permissive disk detection", () => {
  it("still mounts a headerless image", () => {
    // JV1 has no signature — its plugin's detector is literally `() => true`,
    // "JV1 accepts anything as fallback". That is right for a floppy drive
    // mounting a disk the user has chosen, and it is why detection alone can
    // never tell a converter that a file is not a disk.
    const jv1 = new Uint8Array(2 * 10 * 256);

    expect(() => diskFormatRegistry.create(jv1)).not.toThrow();
  });

  it("accepts the text file too, which is why the converter checks the result", () => {
    // The reason the fix is a zero-track check rather than stricter detection.
    const parsed = diskFormatRegistry.create(textFile());

    expect(parsed.tracks).toBe(0);
  });
});

describe("tape converter input validation", () => {
  it("refuses a text file named .tap", () => {
    const result = detectTape(textFile(), "garbage.tap");

    expect("error" in result).toBe(true);
  });

  it("does not trust the extension over the content", () => {
    // The registry's own detectors get it right; only the converter's
    // extension fallback did not consult them.
    const format = cassetteFormatRegistry.detect(textFile(), "garbage.tap", { strict: true });

    expect(format).toBeUndefined();
  });

  it("still falls back to the extension when the caller is not strict", () => {
    const format = cassetteFormatRegistry.detect(textFile(), "garbage.tap");

    expect(format).toBeDefined();
  });
});

describe("advertised tape extensions", () => {
  it("names only extensions a registered format claims", () => {
    // `.bin` was advertised in the drop zone and the file picker, and no format
    // claims it — choosing one got as far as "Unrecognized file format".
    const claimed = new Set(
      cassetteFormatRegistry.getAll().flatMap((format) => format.extensions.map((e) => e.toLowerCase())),
    );

    const advertised = ACCEPTED_EXTENSIONS.split(",");
    expect(advertised.length).toBeGreaterThan(0);
    for (const extension of advertised) {
      expect(claimed.has(extension)).toBe(true);
    }
  });
});

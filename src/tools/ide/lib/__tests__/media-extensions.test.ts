/**
 * The extensions the IDE's file pickers offer for disks and tapes.
 *
 * Each picker wrote its list out, beside the tables in lib/ that say what is
 * read. A list written twice drifts: the cassette deck once offered `.t64`,
 * which nothing reads, and the tape converter `.bin`, which no format claims.
 * The lists are in lib/ now, once each, and every entry has something that
 * reads it.
 */
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { BLANK_DISK_FORMATS, DISK_IMAGE_EXTENSIONS, DRIVE_IMAGE_EXTENSIONS, diskFormatFromName } from "@/tools/ide/lib/blank-disk";
import { DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";
import { ACCEPTED_EXTENSIONS, CASSETTE_DECK_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";
import { ensureFormatsRegistered } from "@/tools/ide/lib/tape-converter/convert";

beforeAll(ensureFormatsRegistered);

describe("disk image extensions", () => {
  it("are the converter's formats and .dsk, which all of them are saved under", () => {
    // The list stands in the drives' own light module; the converter's table is what it is held to.
    expect(DISK_IMAGE_EXTENSIONS).toEqual([...DISK_FORMATS.map((format) => format.extension), ".dsk"]);
  });

  it("are what a drive's picker offers, with a raw dump", () => {
    expect(DRIVE_IMAGE_EXTENSIONS).toEqual([...DISK_IMAGE_EXTENSIONS, ".bin"]);
  });

  it("each have a way of being read by a drive", () => {
    // A named format is read as that format; a .dsk by its content, which is what "" asks for;
    // a raw dump as JV1, which is a raw dump of sectors.
    const readAs = Object.fromEntries(DRIVE_IMAGE_EXTENSIONS.map((extension) => [extension, diskFormatFromName(`disk${extension}`)]));

    expect(readAs).toEqual({ ".jv1": "jv1", ".jv3": "jv3", ".dmk": "dmk", ".dsk": "", ".bin": "jv1" });
  });

  it("each name a format the drives have a reader for", () => {
    const readers = new Set(DISK_FORMATS.map((format) => format.id));

    for (const extension of DRIVE_IMAGE_EXTENSIONS) {
      const format = diskFormatFromName(`disk${extension}`);
      if (format !== "") expect(readers.has(format)).toBe(true);
    }
  });

  it("include every format a blank disk can be made in", () => {
    for (const format of BLANK_DISK_FORMATS) expect(DISK_IMAGE_EXTENSIONS).toContain(`.${format}`);
  });
});

describe("the cassette deck's extensions", () => {
  const deck = CASSETTE_DECK_EXTENSIONS.split(",");

  it("are every tape the converter reads, and a raw dump", () => {
    expect(deck).toEqual([...ACCEPTED_EXTENSIONS.split(","), ".bin"]);
  });

  it("each have something that reads them: a registered format, or the machine's own encoding for raw bytes", () => {
    const claimed = new Set(cassetteFormatRegistry.getAll().flatMap((format) => format.extensions.map((e) => e.toLowerCase())));
    // What is no container goes to the machine as raw bytes: a .bin, and a .cas that is the TRS-80's own.
    const raw = new Set([".bin", ".cas"]);

    for (const extension of deck) expect(claimed.has(extension) || raw.has(extension)).toBe(true);
    expect(deck).not.toContain(".t64");
  });
});

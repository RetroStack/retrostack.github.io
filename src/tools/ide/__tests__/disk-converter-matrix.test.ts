/**
 * The disk converter, format by format.
 *
 * `disk-formats.test.ts` asserts the readers and writers against the format
 * specifications — the right test, because the two were once wrong in matching
 * pairs and a round trip alone would have passed. This is the layer above: the
 * conversion matrix, the detection rules, and what happens to a file that is
 * not a disk at all.
 *
 * Every fixture is synthesised by the writers themselves. Real TRS-80 images
 * are copyrighted and none are in the repo; a disk written here and read back
 * here is self-describing, and the spec-level assertions live next door.
 */
import { convertDisk, detectAndParse, DISK_FORMATS, formatBytes } from "@/tools/ide/lib/disk-converter/convert";

const SECTORS_PER_TRACK = 10;
const SECTOR_SIZE = 256;

/**
 * A JV1 image whose every sector is filled with a value derived from its
 * position, so a conversion that loses or reorders a sector is visible.
 */
function makeJv1(tracks = 3): Uint8Array {
  const data = new Uint8Array(tracks * SECTORS_PER_TRACK * SECTOR_SIZE);
  for (let track = 0; track < tracks; track += 1) {
    for (let sector = 0; sector < SECTORS_PER_TRACK; sector += 1) {
      const offset = (track * SECTORS_PER_TRACK + sector) * SECTOR_SIZE;
      data.fill((track * SECTORS_PER_TRACK + sector) & 0xff, offset, offset + SECTOR_SIZE);
    }
  }
  return data;
}

/** Every sector of a parsed image, in track/sector order. */
function readAllSectors(data: Uint8Array, formatId: string, tracks: number): number[][] {
  const parsed = detectAndParse(data, `disk.${formatId}`);
  if ("error" in parsed) throw new Error(parsed.error);
  const out: number[][] = [];
  for (let track = 0; track < tracks; track += 1) {
    for (let sector = 0; sector < SECTORS_PER_TRACK; sector += 1) {
      const bytes = parsed.disk.readSector(track, sector);
      out.push(bytes ? Array.from(bytes.subarray(0, SECTOR_SIZE)) : []);
    }
  }
  return out;
}

const FORMAT_IDS = DISK_FORMATS.map((f) => f.id);

describe("the format list", () => {
  it("offers exactly the three TRS-80 formats", () => {
    expect(FORMAT_IDS).toEqual(["jv1", "jv3", "dmk"]);
  });

  it("gives every format a name and a dotted extension", () => {
    for (const format of DISK_FORMATS) {
      expect(format.name.length).toBeGreaterThan(0);
      expect(format.extension).toMatch(/^\./);
    }
  });
});

describe("the conversion matrix", () => {
  const PAIRS = FORMAT_IDS.flatMap((from) => FORMAT_IDS.map((to) => [from, to] as const));

  it.each(PAIRS)("%s → %s produces a readable image", (from, to) => {
    const jv1 = makeJv1();
    const source = from === "jv1" ? jv1 : convertDisk(jv1, "jv1", from);

    const converted = convertDisk(source, from, to);

    const parsed = detectAndParse(converted, `out.${to}`);
    expect("error" in parsed ? parsed.error : parsed.formatId).toBe(to);
  });

  it.each(PAIRS)("%s → %s keeps the sector data", (from, to) => {
    const jv1 = makeJv1();
    const source = from === "jv1" ? jv1 : convertDisk(jv1, "jv1", from);
    const expected = readAllSectors(source, from, 3);

    const converted = convertDisk(source, from, to);

    expect(readAllSectors(converted, to, 3)).toEqual(expected);
  });

  it.each(FORMAT_IDS)("jv1 → %s → jv1 comes back byte for byte", (via) => {
    const original = makeJv1();

    const there = convertDisk(original, "jv1", via);
    const back = convertDisk(there, via, "jv1");

    expect(Array.from(back)).toEqual(Array.from(original));
  });

  it("keeps the geometry across a conversion", () => {
    const jv1 = makeJv1(5);
    const parsed = detectAndParse(jv1, "disk.jv1");
    if ("error" in parsed) throw new Error(parsed.error);

    const dmk = convertDisk(jv1, "jv1", "dmk");
    const reparsed = detectAndParse(dmk, "disk.dmk");
    if ("error" in reparsed) throw new Error(reparsed.error);

    expect(reparsed.info.tracks).toBe(parsed.info.tracks);
    expect(reparsed.info.sectorsPerTrack).toBe(parsed.info.sectorsPerTrack);
  });
});

describe("detection", () => {
  it.each(FORMAT_IDS)("names %s from its extension", (id) => {
    const data = id === "jv1" ? makeJv1() : convertDisk(makeJv1(), "jv1", id);

    const parsed = detectAndParse(data, `disk.${id}`);

    expect("error" in parsed ? parsed.error : parsed.formatId).toBe(id);
  });

  describe("a file named .dsk, which says nothing about its format", () => {
    // The name is used for all three. It was read as DMK whatever it held: a
    // JV1 or a JV3 was then refused as having no tracks, or mounted as nonsense.
    const TRACKS = 35;
    const jv1 = makeJv1(TRACKS);

    it.each(FORMAT_IDS)("is read as the %s it holds", (id) => {
      const data = id === "jv1" ? jv1 : convertDisk(jv1, "jv1", id);

      const parsed = detectAndParse(data, "disk.dsk");

      expect("error" in parsed ? parsed.error : parsed.formatId).toBe(id);
    });

    it.each(FORMAT_IDS)("gives back every sector of the %s", (id) => {
      const data = id === "jv1" ? jv1 : convertDisk(jv1, "jv1", id);
      const parsed = detectAndParse(data, "disk.dsk");
      if ("error" in parsed) throw new Error(parsed.error);

      expect(parsed.info.tracks).toBe(TRACKS);
      for (const [track, sector] of [[0, 0], [17, 3], [34, 9]] as const) {
        expect([id, track, sector, [...new Set(parsed.disk.readSector(track, sector)?.subarray(0, SECTOR_SIZE))]]).toEqual([id, track, sector, [(track * SECTORS_PER_TRACK + sector) & 0xff]]);
      }
    });

    it("is read as a JV1 when it is a disk somebody formatted", () => {
      // A formatted disk's first sector is its boot code, which no JV3 table and no DMK header starts like.
      const formatted = makeJv1(TRACKS);
      formatted.set([0x00, 0xfe, 0x11, 0xf3, 0x21, 0x00, 0x42], 0);

      const parsed = detectAndParse(formatted, "disk.dsk");

      expect("error" in parsed ? parsed.error : parsed.formatId).toBe("jv1");
    });
  });

  it("falls back to content detection for an unknown extension", () => {
    // JV1 is headerless and its plugin accepts anything as a fallback, so an
    // unhinted file that is really a JV1 still parses.
    const parsed = detectAndParse(makeJv1(), "disk.image");

    expect("error" in parsed).toBe(false);
  });

  it("prefers the extension hint over what the content would suggest", () => {
    /*
     * The registry is priority-ordered and JV1 accepts anything, so without a
     * hint a JV3 file could be read as a headerless JV1 - which would parse
     * cleanly and silently produce nonsense. The hint is what stops that.
     */
    const jv3 = convertDisk(makeJv1(), "jv1", "jv3");

    const hinted = detectAndParse(jv3, "disk.jv3");

    expect("error" in hinted ? hinted.error : hinted.formatId).toBe("jv3");
  });
});

describe("refusing what is not a disk", () => {
  it("refuses a short text file, naming the file", () => {
    const text = new TextEncoder().encode("This is not a disk image, it is a sentence.");

    const result = detectAndParse(text, "garbage.jv1");

    expect("error" in result).toBe(true);
    expect((result as { error: string }).error).toContain("garbage.jv1");
  });

  it("refuses prose claiming impossible geometry through the DMK header", () => {
    /*
     * The zero-track gate alone only catches formats that compute their track
     * count from the file size. DMK reads it out of byte 1, so 81 bytes
     * beginning "This is..." reported 104 tracks - the letter 'h' - and was
     * offered for conversion. The byte-count check is what catches it.
     */
    const prose = new TextEncoder().encode(
      "This is a perfectly ordinary paragraph of text that is not a disk image at all.",
    );

    const result = detectAndParse(prose, "prose.dmk");

    expect("error" in result).toBe(true);
    expect((result as { error: string }).error).toMatch(/tracks|not a disk/i);
  });

  it("refuses the same prose through every extension, not just one", () => {
    const prose = new TextEncoder().encode(
      "This is a perfectly ordinary paragraph of text that is not a disk image at all.",
    );

    for (const name of ["prose.jv1", "prose.jv3", "prose.dmk", "prose.dsk", "prose"]) {
      expect("error" in detectAndParse(prose, name)).toBe(true);
    }
  });

  it("refuses an empty file", () => {
    expect("error" in detectAndParse(new Uint8Array(0), "empty.jv1")).toBe(true);
  });

  it("explains rather than throwing", () => {
    // The view renders the message; an exception would take the page down.
    expect(() => detectAndParse(new Uint8Array([1, 2, 3]), "tiny.jv1")).not.toThrow();
  });
});

describe("a blank disk, as the floppy panel creates one", () => {
  /**
   * The JV1 branch of `FloppyDrivePanel`'s `handleCreate`, reproduced. A blank
   * JV1 is just zeroed sector space, so this is the same bytes the panel makes.
   */
  function blankJv1(tracks: number): Uint8Array {
    return new Uint8Array(tracks * SECTORS_PER_TRACK * SECTOR_SIZE);
  }

  /**
   * The JV3 branch, reproduced **including its size code**, which is the point.
   */
  function blankJv3(tracks: number, sizeCode: number): Uint8Array {
    const headerSize = 2901 * 3 + 1;
    const totalSectors = tracks * SECTORS_PER_TRACK;
    const data = new Uint8Array(headerSize + totalSectors * SECTOR_SIZE);
    for (let i = 0; i < 2901; i += 1) {
      data[i * 3] = 0xff;
      data[i * 3 + 1] = 0xff;
      data[i * 3 + 2] = 0xfc;
    }
    let entry = 0;
    for (let t = 0; t < tracks; t += 1) {
      for (let s = 0; s < SECTORS_PER_TRACK && entry < 2901; s += 1) {
        data[entry * 3] = t;
        data[entry * 3 + 1] = s;
        data[entry * 3 + 2] = sizeCode;
        entry += 1;
      }
    }
    return data;
  }

  it("parses a blank JV1 with the geometry it was asked for", () => {
    const parsed = detectAndParse(blankJv1(40), "blank-40t.jv1");
    if ("error" in parsed) throw new Error(parsed.error);

    expect(parsed.info.tracks).toBe(40);
    expect(parsed.info.sectorsPerTrack).toBe(SECTORS_PER_TRACK);
  });

  it("reads every sector of a blank JV1 as zeros", () => {
    const parsed = detectAndParse(blankJv1(2), "blank-2t.jv1");
    if ("error" in parsed) throw new Error(parsed.error);

    const first = parsed.disk.readSector(0, 0);
    expect(first).not.toBeNull();
    expect(Array.from(first!.subarray(0, SECTOR_SIZE))).toEqual(new Array(SECTOR_SIZE).fill(0));
  });

  it("converts a blank JV1 to the other formats", () => {
    for (const target of ["jv3", "dmk"]) {
      const converted = convertDisk(blankJv1(2), "jv1", target);
      expect("error" in detectAndParse(converted, `blank.${target}`)).toBe(false);
    }
  });

  /** A JV3 laid out in 256-byte slots, each stamped with its own index. */
  function stampedJv3(tracks: number, sizeCode: number): Uint8Array {
    const data = blankJv3(tracks, sizeCode);
    const headerSize = 2901 * 3 + 1;
    for (let i = 0; i < tracks * SECTORS_PER_TRACK; i += 1) {
      data.fill(i + 1, headerSize + i * SECTOR_SIZE, headerSize + (i + 1) * SECTOR_SIZE);
    }
    return data;
  }

  it("overlaps every sector of a blank JV3, because the size code is wrong", () => {
    /*
     * `FloppyDrivePanel.handleCreate` writes size code `0x01` with the comment
     * "256 bytes, single density". The codes are **not** in ascending order:
     * for a used entry 0 is 256 bytes and 1 is 128 - the same mistake
     * `convertDisk` used to make and had fixed, with `disk-formats.test.ts`
     * pinning the correct mapping.
     *
     * The reader advances by the declared size, so with code 1 each sector
     * starts 128 bytes after the last while the data was laid out in 256-byte
     * slots: sector 1 reads the back half of sector 0. It is invisible on a
     * freshly created disk because every byte is zero, and corrupts the moment
     * the emulator writes to it. Pinned as it stands. Reported, not fixed.
     */
    const asWritten = detectAndParse(stampedJv3(2, 0x01), "blank.jv3");
    const asItShouldBe = detectAndParse(stampedJv3(2, 0x00), "blank.jv3");
    if ("error" in asWritten || "error" in asItShouldBe) throw new Error("fixture did not parse");

    // Correct: consecutive sectors carry consecutive stamps.
    expect(asItShouldBe.disk.readSector(0, 0)?.[0]).toBe(1);
    expect(asItShouldBe.disk.readSector(0, 1)?.[0]).toBe(2);

    // As written: sector 1 lands inside sector 0.
    expect(asWritten.disk.readSector(0, 0)?.[0]).toBe(1);
    expect(asWritten.disk.readSector(0, 1)?.[0]).toBe(1);
  });

  it("is invisible on a disk that is still all zeros", () => {
    // Which is why it has survived: a blank disk reads back correctly whatever
    // the size code says.
    const parsed = detectAndParse(blankJv3(2, 0x01), "blank.jv3");
    if ("error" in parsed) throw new Error(parsed.error);

    expect(Array.from(parsed.disk.readSector(0, 1)!.subarray(0, 16))).toEqual(new Array(16).fill(0));
  });
});

describe("formatBytes", () => {
  it.each([
    [0, /0/],
    [512, /512/],
    [1024, /1/],
    [1024 * 1024, /1/],
  ])("renders %i", (value, pattern) => {
    expect(formatBytes(value)).toMatch(pattern);
  });

  it("names the unit rather than printing a bare number", () => {
    expect(formatBytes(1024)).toMatch(/[KMB]/i);
  });
});

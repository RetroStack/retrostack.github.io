/**
 * What a disk image holds, and what converting it would lose.
 *
 * The converter reads a disk through the drive's eyes: side 0, in 256-byte
 * sectors, numbered from 0. Whatever else the file held - a second side,
 * double density, sectors of another size, deleted-data marks - was dropped
 * without a word, while the page called DMK "highest fidelity". And JV1,
 * which is nothing but ten 256-byte sectors a track end to end, was written
 * from disks of eighteen: every track after the first read back scrambled.
 */
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { conversionReport, convertDisk, detectAndParse } from "@/tools/ide/lib/disk-converter/convert";
import { openDiskImage } from "@/tools/ide/lib/disk-converter/session";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { dmkImage, jv3Image, pattern, sectorsOf } from "./helpers/disk-fixtures";

/** Two tracks of ten 256-byte single-density sectors: what every format here holds. */
const PLAIN = sectorsOf(2, 10);
/** Two tracks of eighteen double-density sectors, as a double-density TRS-80 disk has them. */
const DOUBLE = sectorsOf(2, 18, { doubleDensity: true });

const summary = (image: { sectors(): { side: number; size: number; doubleDensity: boolean; specialMark: boolean }[] }) => {
  const sectors = image.sectors();
  return {
    count: sectors.length,
    side1: sectors.filter((s) => s.side === 1).length,
    sizes: [...new Set(sectors.map((s) => s.size))].sort((a, b) => a - b),
    double: sectors.filter((s) => s.doubleDensity).length,
    special: sectors.filter((s) => s.specialMark).length,
  };
};

describe("what an image holds", () => {
  it("is ten plain sectors a track in a JV1, which can hold nothing else", () => {
    expect(summary(new JV1DiskImage(new Uint8Array(3 * 10 * 256)))).toEqual({ count: 30, side1: 0, sizes: [256], double: 0, special: 0 });
  });

  it("is read off a JV3's table: the side, size, density and data mark of every entry", () => {
    const image = new JV3DiskImage(
      jv3Image([
        ...PLAIN,
        ...sectorsOf(1, 10, { side: 1 }),
        { track: 2, sector: 0, data: pattern(1, 128) },
        { track: 2, sector: 1, data: pattern(2, 512), doubleDensity: true },
        { track: 2, sector: 2, data: pattern(3), mark: 0xfa },
      ]),
    );

    expect(summary(image)).toEqual({ count: 33, side1: 10, sizes: [128, 256, 512], double: 1, special: 1 });
    // The drive still sees side 0 only, as before.
    expect(image.sectors().find((s) => s.side === 1)).toMatchObject({ track: 0, sector: 0, size: 256 });
  });

  it("is read off a DMK's ID fields, pointers and data marks, on both sides", () => {
    const image = new DMKDiskImage(
      dmkImage(
        0x00,
        [
          { density: "single", doubled: true, sectors: [{ track: 0, sector: 0, data: pattern(1) }, { track: 0, sector: 1, data: pattern(2), mark: 0xf8 }] },
          { density: "double", doubled: false, sectors: [{ track: 0, sector: 0, side: 1, data: pattern(3, 512) }] },
        ],
        2,
      ),
    );

    expect(summary(image)).toEqual({ count: 3, side1: 1, sizes: [256, 512], double: 1, special: 1 });
  });
});

describe("what a conversion would lose", () => {
  const reportFor = (image: Uint8Array, format: string, target: string) => {
    const parsed = detectAndParse(image, `disk.${format}`);
    if ("error" in parsed) throw new Error(parsed.error);
    return conversionReport(parsed.disk, target);
  };

  it.each(["jv1", "dmk"])("is nothing, for a plain single-density disk to %s", (target) => {
    expect(reportFor(jv3Image(PLAIN), "jv3", target)).toEqual({ refused: null, losses: [] });
  });

  it("names the second side, which is left out", () => {
    const image = jv3Image([...PLAIN, ...sectorsOf(2, 10, { side: 1 })]);

    expect(reportFor(image, "jv3", "dmk")).toEqual({ refused: null, losses: ["Side 1 (20 sectors): left out. Only side 0 is converted."] });
  });

  it("names double density, which is written as single", () => {
    const image = jv3Image(sectorsOf(2, 10, { doubleDensity: true }));

    expect(reportFor(image, "jv3", "dmk").losses).toEqual(["Double density (20 sectors): written as single density."]);
  });

  it("names sectors of another size, and what becomes of them", () => {
    const image = jv3Image([...PLAIN.slice(0, 19), { track: 1, sector: 9, data: pattern(9, 512) }]);

    expect(reportFor(image, "jv3", "dmk").losses).toEqual(["Sectors that are not 256 bytes (1 sector, of 512 bytes): written as 256 bytes, cut short or filled out with zeros."]);
  });

  it("names deleted-data marks, which a TRSDOS directory track is written with", () => {
    const image = jv3Image(PLAIN.map((sector) => (sector.track === 1 ? { ...sector, mark: 0xfa } : sector)));

    expect(reportFor(image, "jv3", "dmk").losses).toEqual(["Deleted-data and other special data marks (10 sectors): written as normal data marks."]);
    expect(reportFor(image, "jv3", "jv1").losses).toEqual(["Deleted-data and other special data marks (10 sectors): written as normal data marks."]);
  });

  it("names each of them when there are several, counting side 0 only for what side 0 loses", () => {
    const image = jv3Image([...sectorsOf(2, 10, { doubleDensity: true }), ...sectorsOf(2, 10, { side: 1, doubleDensity: true })]);

    expect(reportFor(image, "jv3", "dmk").losses).toEqual([
      "Side 1 (20 sectors): left out. Only side 0 is converted.",
      "Double density (20 sectors): written as single density.",
    ]);
  });
});

describe("what cannot be converted at all", () => {
  const double = jv3Image(DOUBLE);
  const parsed = () => {
    const result = detectAndParse(double, "double.jv3");
    if ("error" in result) throw new Error(result.error);
    return result.disk;
  };

  it("is a JV1 from a disk of eighteen sectors a track", () => {
    // It was written, 18 sectors to the track, and read back as ten: track 1
    // sector 0 came out as track 0 sector 10.
    const refused = "JV1 holds 10 sectors of 256 bytes on every track and nothing else. This disk has 18 sectors a track.";

    expect(conversionReport(parsed(), "jv1")).toEqual({ refused, losses: [] });
    expect(() => convertDisk(double, "jv3", "jv1")).toThrow(refused);
  });

  it("is a JV1 from a disk with sectors that are not 256 bytes", () => {
    const image = jv3Image(sectorsOf(2, 10, {}, 128));

    expect(() => convertDisk(image, "jv3", "jv1")).toThrow("JV1 holds 10 sectors of 256 bytes on every track and nothing else. This disk has sectors of 128 bytes.");
  });

  it("is a DMK from a disk of eighteen sectors a track", () => {
    // The tracks written are single density and have room for ten. Eighteen
    // ran on into the next track's table, and off the end of the last.
    const refused = "The DMK images written here are single density, and a single-density track holds 10 sectors. This disk has 18 sectors a track.";

    expect(conversionReport(parsed(), "dmk")).toEqual({ refused, losses: [] });
    expect(() => convertDisk(double, "jv3", "dmk")).toThrow(refused);
  });

  it("is still a JV3 from a DMK of eighteen sectors a track, with every sector in it", () => {
    const image = dmkImage(0x10, [0, 1].map((track) => ({ density: "double" as const, doubled: false, sectors: DOUBLE.filter((s) => s.track === track) })));

    const converted = new JV3DiskImage(convertDisk(image, "dmk", "jv3"));

    expect([converted.tracks, converted.sectorsPerTrack]).toEqual([2, 18]);
    for (const { track, sector, data } of DOUBLE) expect([track, sector, [...converted.readSector(track, sector)!]]).toEqual([track, sector, [...data]]);
  });
});

describe("opening an image on the page", () => {
  afterEach(() => useDiskConverterStore.getState().reset());

  it("works out each conversion before any is asked for", () => {
    openDiskImage("double.jv3", jv3Image(DOUBLE));

    expect(useDiskConverterStore.getState().conversions).toEqual({
      jv1: { refused: expect.stringContaining("This disk has 18 sectors a track."), losses: [] },
      dmk: { refused: expect.stringContaining("This disk has 18 sectors a track."), losses: [] },
    });
  });

  it("has none for a file that is not a disk, and none once the image is cleared", () => {
    openDiskImage("prose.jv3", new TextEncoder().encode("this is prose, not a disk image"));
    expect(useDiskConverterStore.getState().conversions).toEqual({});

    openDiskImage("plain.jv3", jv3Image(PLAIN));
    expect(Object.keys(useDiskConverterStore.getState().conversions)).toEqual(["jv1", "dmk"]);
    useDiskConverterStore.getState().reset();
    expect(useDiskConverterStore.getState().conversions).toEqual({});
  });
});

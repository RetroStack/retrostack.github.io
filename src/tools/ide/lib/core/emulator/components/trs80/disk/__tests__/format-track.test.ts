/**
 * A track laid out afresh in a disk image, as Write Track does.
 *
 * JV3 as Tim Mann's dskspec.html has it: a sector's flags hold its density
 * (80H), its data mark (60H), its side (10H) and its size; a freed entry
 * keeps its size and its place, under track and sector FFH; a new sector
 * takes a free place of its size where there is one, and the end otherwise;
 * what is free after the last sector in use is cut off. JV1 has ten sectors a
 * track and nowhere to say anything else. DMK keeps the track as written,
 * with a table of where its ID marks are.
 */
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { writtenTrack } from "@/tools/ide/lib/core/emulator/disk/track-format";
import { blankDisk } from "@/tools/ide/lib/blank-disk";
import { dmkImage, jv3Image, pattern, sectorsOf } from "@/tools/ide/testing/disk-fixtures";
import { fmFormat, mfmFormat, type FormatOptions } from "@/tools/ide/testing/format-streams";

const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const fm = (track: number, sectors: readonly number[], options?: FormatOptions) => writtenTrack(fmFormat(track, sectors, options), false, 3125);
const mfm = (track: number, sectors: readonly number[], options?: FormatOptions) => writtenTrack(mfmFormat(track, sectors, options), true, 6250);
const filled = (byte: number, size = 256) => new Uint8Array(size).fill(byte);
const JV3_HEADER = 2901 * 3 + 1;

describe("a track laid out afresh in a JV3", () => {
  it("has the sectors it was given, with their data, and leaves every other track as it was", () => {
    const disk = new JV3DiskImage(jv3Image(sectorsOf(3, 10)));
    const other = disk.readSector(2, 4)!.slice();

    expect(disk.formatTrack(1, 0, fm(1, TEN, { fill: (sector) => 0xc0 + sector }))).toBe(true);

    expect(disk.readSector(1, 6)).toEqual(filled(0xc6));
    expect(disk.readSector(2, 4)).toEqual(other);
    expect(disk.readSector(0, 0)).toEqual(pattern(1));
  });

  it("loses the sectors the track had: numbered from 1, it has no sector 0", () => {
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);

    disk.formatTrack(5, 0, fm(5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));

    expect(disk.readSector(5, 0)).toBeNull();
    expect(disk.readSector(5, 10)).toEqual(filled(0xe5));
    expect(disk.sectors().filter((sector) => sector.track === 5).map((sector) => sector.sector)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("puts the new sectors where the old ones were: the file is no longer, and reads the same when opened again", () => {
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);
    const before = disk.toBytes().length;

    disk.formatTrack(9, 0, fm(9, TEN, { fill: 0x42 }));

    expect(disk.toBytes()).toHaveLength(before);
    const reopened = new JV3DiskImage(disk.toBytes());
    expect(reopened.readSector(9, 3)).toEqual(filled(0x42));
    expect(reopened.sectors()).toHaveLength(350);
    expect([reopened.tracks, reopened.sectorsPerTrack]).toEqual([35, 10]);
  });

  it("grows by a track formatted past its last, and says how many tracks it has now", () => {
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);

    expect(disk.formatTrack(35, 0, fm(35, TEN, { fill: 0x35 }))).toBe(true);

    expect(disk.tracks).toBe(36);
    expect(disk.toBytes()).toHaveLength(JV3_HEADER + 360 * 256);
    expect(new JV3DiskImage(disk.toBytes()).readSector(35, 9)).toEqual(filled(0x35));
  });

  it("says in each sector's flags what it is: density, side, size and data mark", () => {
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);

    disk.formatTrack(2, 1, mfm(2, [1, 2], { head: 1 }));
    disk.formatTrack(17, 0, fm(17, [0, 1], { mark: 0xfa, sizeCode: 0 }));

    const reopened = new JV3DiskImage(disk.toBytes());
    expect(reopened.sectors().filter((sector) => sector.track === 2 && sector.side === 1)).toEqual([
      { track: 2, side: 1, sector: 1, size: 256, doubleDensity: true, specialMark: false },
      { track: 2, side: 1, sector: 2, size: 256, doubleDensity: true, specialMark: false },
    ]);
    expect(reopened.sectors().filter((sector) => sector.track === 17)).toEqual([
      { track: 17, side: 0, sector: 0, size: 128, doubleDensity: false, specialMark: true },
      { track: 17, side: 0, sector: 1, size: 128, doubleDensity: false, specialMark: true },
    ]);
    // Side 0 of track 2 is as it was.
    expect(reopened.readSector(2, 5, 0)).toEqual(filled(0x00));
  });

  it("keeps a freed place for a sector of its size, and the data after it where it was", () => {
    // Track 0's ten sectors make way for two; the eight places left stay, free, before track 1's.
    const disk = new JV3DiskImage(jv3Image(sectorsOf(2, 10)));

    disk.formatTrack(0, 0, fm(0, [0, 1], { fill: 0x77 }));

    const reopened = new JV3DiskImage(disk.toBytes());
    expect(reopened.readSector(0, 1)).toEqual(filled(0x77));
    expect(reopened.readSector(0, 2)).toBeNull();
    expect(reopened.readSector(1, 9)).toEqual(pattern(20));
    expect(reopened.toBytes()).toHaveLength(JV3_HEADER + 20 * 256);
  });

  it("cuts off what is free after the last sector in use", () => {
    const disk = new JV3DiskImage(jv3Image(sectorsOf(2, 10)));

    // A track with nothing on it: its sectors are freed, and they were the last.
    expect(disk.formatTrack(1, 0, writtenTrack(new Array<number>(3125).fill(0xff), false, 3125))).toBe(true);

    expect(disk.toBytes()).toHaveLength(JV3_HEADER + 10 * 256);
    expect(disk.tracks).toBe(1);
  });

  it("keeps the byte that says whether the disk may be written", () => {
    const image = blankDisk("jv3", 35).data;
    const disk = new JV3DiskImage(image);

    disk.formatTrack(0, 0, fm(0, TEN));

    expect(disk.toBytes()[JV3_HEADER - 1]).toBe(image[JV3_HEADER - 1]);
  });

  it("refuses an ID that names another track, and is left as it was", () => {
    // A JV3 knows a sector by the track its ID names, and a drive reads it by where the head is.
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);
    const before = disk.toBytes();

    expect(disk.formatTrack(3, 0, fm(4, TEN))).toBe(false);

    expect(disk.toBytes()).toEqual(before);
  });

  it("refuses more sectors than its table has places, and is left as it was", () => {
    // 800 sectors are in use. The second sides of 210 tracks take 2100 more, which leaves one place.
    const disk = new JV3DiskImage(blankDisk("jv3", 80).data);
    for (let track = 0; track < 210; track++) expect(disk.formatTrack(track, 1, fm(track, TEN))).toBe(true);
    const before = disk.toBytes();

    expect(disk.formatTrack(210, 1, fm(210, [0, 1]))).toBe(false);

    expect(disk.toBytes()).toEqual(before);
    expect(disk.formatTrack(210, 1, fm(210, [0]))).toBe(true);
  });
});

describe("a track laid out afresh in a JV1", () => {
  const blank = () => new JV1DiskImage(new Uint8Array(35 * 10 * 256).fill(0x11));

  it("takes the ten sectors it has, in whatever order they come", () => {
    const disk = blank();

    expect(disk.formatTrack(4, 0, fm(4, [0, 5, 1, 6, 2, 7, 3, 8, 4, 9], { fill: (sector) => 0x90 + sector }))).toBe(true);

    expect(disk.readSector(4, 7)).toEqual(filled(0x97));
    expect(disk.readSector(3, 7)).toEqual(filled(0x11));
  });

  it.each([
    ["sectors numbered from 1", () => fm(4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), 4, 0],
    ["fewer than ten sectors", () => fm(4, [0, 1, 2, 3, 4]), 4, 0],
    ["sectors of 128 bytes", () => fm(4, TEN, { sizeCode: 0 }), 4, 0],
    ["double density", () => mfm(4, TEN), 4, 0],
    ["IDs that name another track", () => fm(5, TEN), 4, 0],
    ["a second side", () => fm(4, TEN), 4, 1],
    ["a track past its last", () => fm(35, TEN), 35, 0],
  ])("refuses %s, which it has nowhere to keep, and is left as it was", (_what, track, at, side) => {
    const disk = blank();

    expect(disk.formatTrack(at, side, track())).toBe(false);

    expect(disk.toBytes()).toEqual(new Uint8Array(35 * 10 * 256).fill(0x11));
  });
});

describe("a track laid out afresh in a DMK", () => {
  const TRACK_LENGTH = 0x1900;
  const sector = (track: number, n: number) => ({ track, sector: n, data: pattern(n) });
  /** Two tracks of one sector each: double density, or single with every byte held twice. */
  const image = (density: "single" | "double", options = 0x10) =>
    dmkImage(options, [0, 1].map((track) => ({ density, doubled: density === "single" && (options & 0xc0) === 0, sectors: [sector(track, 1)] })));
  const trackAt = (bytes: Uint8Array, track: number) => bytes.subarray(16 + track * TRACK_LENGTH, 16 + (track + 1) * TRACK_LENGTH);
  const pointer = (track: Uint8Array, n: number) => track[n * 2]! | (track[n * 2 + 1]! << 8);

  it("keeps the track as it was written, with a table of where its ID marks are", () => {
    const disk = new DMKDiskImage(image("double"));
    const written = mfm(1, [1, 2, 3], { fill: 0x3c });

    expect(disk.formatTrack(1, 0, written)).toBe(true);

    const track = trackAt(disk.toBytes(), 1);
    // The track's bytes follow the table's 128; each pointer counts from the table's start, with bit 15 for double density.
    expect([...track.subarray(128, 128 + 6250)]).toEqual([...written.raw]);
    expect([0, 1, 2].map((n) => pointer(track, n))).toEqual(written.idMarks.map((at) => 0x8000 | (128 + at)));
    expect(pointer(track, 3)).toBe(0);
    expect(disk.readSector(1, 2)).toEqual(new Uint8Array(256).fill(0x3c));
    expect(disk.readSector(0, 1)).toEqual(pattern(1));
  });

  it("holds a single-density track's bytes twice, as the format has it, and reads them back once", () => {
    const disk = new DMKDiskImage(image("single"));
    const written = fm(0, TEN, { fill: 0x66 });

    expect(disk.formatTrack(0, 0, written)).toBe(true);

    const track = trackAt(disk.toBytes(), 0);
    const at = 128 + written.idMarks[0]! * 2;
    expect(pointer(track, 0)).toBe(at);
    expect([...track.subarray(at, at + 4)]).toEqual([0xfe, 0xfe, 0x00, 0x00]);
    const reopened = new DMKDiskImage(disk.toBytes());
    expect(reopened.readSector(0, 9)).toEqual(new Uint8Array(256).fill(0x66));
    expect(reopened.sectors().filter((s) => s.track === 0)).toHaveLength(10);
  });

  it("holds them once where the header says the disk is single density throughout", () => {
    const disk = new DMKDiskImage(image("single", 0x10 | 0x40));
    const written = fm(1, TEN, { fill: 0x67 });

    expect(disk.formatTrack(1, 0, written)).toBe(true);

    const track = trackAt(disk.toBytes(), 1);
    expect(pointer(track, 0)).toBe(128 + written.idMarks[0]!);
    expect(new DMKDiskImage(disk.toBytes()).readSector(1, 0)).toEqual(new Uint8Array(256).fill(0x67));
  });

  it("gives a sector written afterwards a CRC that is right for its data", () => {
    const disk = new DMKDiskImage(image("double"));
    disk.formatTrack(0, 0, mfm(0, [1, 2]));

    expect(disk.writeSector(0, 2, pattern(9))).toBe(true);

    expect(new DMKDiskImage(disk.toBytes()).readSector(0, 2)).toEqual(pattern(9));
  });

  it("refuses a track or a side it does not have, and is left as it was", () => {
    const bytes = image("double");
    const disk = new DMKDiskImage(bytes);

    expect(disk.formatTrack(2, 0, mfm(2, [1]))).toBe(false);
    expect(disk.formatTrack(0, 1, mfm(0, [1]))).toBe(false);

    expect(disk.toBytes()).toEqual(bytes);
  });
});

/*
 * Read Track gives a track back as it lies on the disk. A DMK has it; a JV1
 * and a JV3 keep sectors, and say how they would lie.
 */
describe("a track read back from an image", () => {
  /** Where `bytes` are in the track. */
  function find(raw: Uint8Array, bytes: number[]): number {
    for (let at = 0; at + bytes.length <= raw.length; at++) {
      if (bytes.every((byte, i) => raw[at + i] === byte)) return at;
    }
    return -1;
  }
  const has = (raw: Uint8Array, bytes: number[]) => find(raw, bytes) >= 0;

  it("is, from a DMK, the track as it was written", () => {
    const double = new DMKDiskImage(dmkImage(0x10, [{ density: "double", doubled: false, sectors: [{ track: 0, sector: 1, data: pattern(1) }] }]));
    const written = mfm(0, [1, 2, 3], { fill: 0x3c });
    double.formatTrack(0, 0, written);

    expect(double.readTrack(0, 0, true)).toEqual(written.raw);
  });

  it("is, from a DMK that holds a single-density track's bytes twice, each byte once", () => {
    const single = new DMKDiskImage(dmkImage(0x10, [{ density: "single", doubled: true, sectors: [{ track: 0, sector: 1, data: pattern(1) }] }]));
    const written = fm(0, TEN, { fill: 0x66 });
    single.formatTrack(0, 0, written);

    expect(single.readTrack(0, 0, false)).toEqual(written.raw);
  });

  it("is, from a DMK, nothing but zeroes for a track or a side it does not have", () => {
    const disk = new DMKDiskImage(dmkImage(0x10, [{ density: "double", doubled: false, sectors: [] }]));

    expect(disk.readTrack(5, 0, true)).toEqual(new Uint8Array(6250));
    expect(disk.readTrack(0, 1, false)).toEqual(new Uint8Array(3125));
  });

  it("is, from a JV3, its sectors of that track and side in the file's order, each as its flags say", () => {
    const disk = new JV3DiskImage(
      jv3Image([
        { track: 2, sector: 7, data: pattern(7) },
        { track: 2, sector: 0, data: pattern(1), mark: 0xfa },
        { track: 2, sector: 3, data: pattern(3), side: 1 },
        { track: 5, sector: 0, data: pattern(5) },
      ]),
    );

    const raw = disk.readTrack(2, 0, false);

    expect(raw).toHaveLength(3125);
    const seven = find(raw, [0xfe, 2, 0, 7, 1]);
    const zero = find(raw, [0xfe, 2, 0, 0, 1]);
    expect(seven).toBeGreaterThan(0);
    expect(zero).toBeGreaterThan(seven);
    expect(has(raw, [0xfb, ...pattern(7)])).toBe(true);
    expect(has(raw, [0xfa, ...pattern(1)])).toBe(true);
    // Not the other side's, nor another track's.
    expect(has(raw, [0xfe, 2, 1, 3, 1])).toBe(false);
    expect(has(raw, [0xfe, 5, 0, 0, 1])).toBe(false);
    expect(has(disk.readTrack(2, 1, false), [0xfe, 2, 1, 3, 1])).toBe(true);
  });

  it("is, from a JV3, only the sectors written in the density it is read in", () => {
    const disk = new JV3DiskImage(blankDisk("jv3", 35).data);
    disk.formatTrack(4, 0, mfm(4, [1, 2], { fill: 0x5a }));

    expect(has(disk.readTrack(4, 0, true), [0xa1, 0xa1, 0xa1, 0xfe, 4, 0, 2, 1])).toBe(true);
    expect(has(disk.readTrack(4, 0, false), [0xfe, 4])).toBe(false);
    // A single-density track read as double has no sectors either.
    expect(has(disk.readTrack(3, 0, true), [0xfe, 3])).toBe(false);
  });

  it("is, from a JV1, its ten sectors, with the directory track's own data mark", () => {
    const image = new Uint8Array(35 * 10 * 256);
    for (let track = 0; track < 35; track++) for (let sector = 0; sector < 10; sector++) image.fill(track * 4 + sector, (track * 10 + sector) * 256, (track * 10 + sector + 1) * 256);
    const disk = new JV1DiskImage(image);

    const raw = disk.readTrack(6, 0, false);
    for (let sector = 0; sector < 10; sector++) {
      expect(has(raw, [0xfe, 6, 0, sector, 1])).toBe(true);
      expect(has(raw, [0xfb, ...new Array<number>(256).fill(6 * 4 + sector)])).toBe(true);
    }
    // Track 17 is TRSDOS's directory, which a Model I marks with FAH.
    expect(has(disk.readTrack(17, 0, false), [0xfa, ...new Array<number>(256).fill(17 * 4)])).toBe(true);
    expect(has(disk.readTrack(17, 0, false), [0xfb, ...new Array<number>(256).fill(17 * 4)])).toBe(false);
    // No such track, and no second side.
    expect(has(disk.readTrack(35, 0, false), [0xfe])).toBe(false);
    expect(has(disk.readTrack(6, 1, false), [0xfe])).toBe(false);
  });
});

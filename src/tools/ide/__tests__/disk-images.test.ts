/**
 * JV3 and DMK disk images, as the formats define them.
 *
 * JV3 is Jeff Vavasour's, written up by Tim Mann (dskspec.html): a table of
 * 2901 three-byte entries, then one byte that is FFH for a writable disk and
 * 00H for a protected one. A used entry's size code 0 is 256 bytes and 1 is
 * 128.
 *
 * DMK is David Keil's; what a byte of it means is taken from xtrs's
 * trs_disk.c. A track is a table of 64 pointers to ID address marks, then the
 * track as written. Bit 15 of a pointer says the mark is double density. A
 * single-density track holds every byte twice, unless the header's option
 * 40H says the disk is single density throughout, or 80H that density is not
 * to be looked at.
 */
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { blankDisk } from "@/tools/ide/lib/blank-disk";
import { crc16, dataCrc, idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";
import { convertDisk } from "@/tools/ide/lib/disk-converter/convert";

const pattern = (seed: number, length = 256) => Uint8Array.from({ length }, (_, index) => (seed + index * 3) & 0xff);

describe("a blank JV3 disk", () => {
  it("has ten sectors of 256 bytes a track, and keeps a whole sector written to it", () => {
    // Its entries said 128 bytes: the second half of everything a program saved was dropped.
    const disk = new JV3DiskImage(blankDisk("jv3", 40).data);
    expect([disk.tracks, disk.sectorsPerTrack]).toEqual([40, 10]);

    expect(disk.writeSector(1, 2, pattern(7))).toBe(true);

    expect([...disk.readSector(1, 2)!]).toEqual([...pattern(7)]);
    // And nothing ran over into the sector after it.
    expect([...disk.readSector(1, 3)!]).toEqual([...new Uint8Array(256)]);
  });

  it("is not write-protected", () => {
    // The byte after the table was left zero, which says protected.
    expect(blankDisk("jv3", 40).data[2901 * 3]).toBe(0xff);
  });
});

describe("a JV3 image written by the converter", () => {
  it("is not write-protected", () => {
    expect(convertDisk(new Uint8Array(35 * 10 * 256), "jv1", "jv3")[2901 * 3]).toBe(0xff);
  });
});

/** A DMK image of one side, built as the format says. */
function dmk(options: number, tracks: { density: "single" | "double"; doubled: boolean; sectors: { track: number; sector: number; data: Uint8Array }[] }[]) {
  const TRACK_LENGTH = 0x1900;
  const out = new Uint8Array(16 + tracks.length * TRACK_LENGTH);
  out[1] = tracks.length;
  out[2] = TRACK_LENGTH & 0xff;
  out[3] = TRACK_LENGTH >> 8;
  out[4] = options;
  tracks.forEach(({ density, doubled, sectors }, t) => {
    const start = 16 + t * TRACK_LENGTH;
    const double = density === "double";
    let at = start + 128;
    const put = (...bytes: number[]) => {
      for (const byte of bytes) for (let copy = 0; copy < (doubled ? 2 : 1); copy++) out[at++] = byte;
    };
    sectors.forEach(({ track, sector, data }, index) => {
      put(...new Array<number>(8).fill(double ? 0x4e : 0xff));
      if (double) put(0xa1, 0xa1, 0xa1);
      const pointer = (at - start) | (double ? 0x8000 : 0);
      out[start + index * 2] = pointer & 0xff;
      out[start + index * 2 + 1] = pointer >> 8;
      const id = [track, 0, sector, 1];
      const idCheck = idCrc(id, double);
      put(0xfe, ...id, idCheck >> 8, idCheck & 0xff);
      put(...new Array<number>(11).fill(double ? 0x4e : 0xff));
      if (double) put(0xa1, 0xa1, 0xa1);
      const dataCheck = dataCrc(0xfb, data, double);
      put(0xfb, ...data, dataCheck >> 8, dataCheck & 0xff);
    });
  });
  return out;
}

const SECTORS = [
  { track: 0, sector: 0, data: pattern(1) },
  { track: 0, sector: 1, data: pattern(2) },
  { track: 0, sector: 5, data: pattern(3) },
];
const read = (image: DMKDiskImage) => SECTORS.map(({ track, sector }) => [...(image.readSector(track, sector) ?? [])]);
const written = SECTORS.map(({ data }) => [...data]);

describe("a DMK image", () => {
  it("is read when its single-density track holds every byte twice", () => {
    // Read a byte at a time, the track number came out FEH and the data every byte doubled.
    const image = new DMKDiskImage(dmk(0x10, [{ density: "single", doubled: true, sectors: SECTORS }]));

    expect(read(image)).toEqual(written);
    expect(image.sectorsPerTrack).toBe(6);
  });

  it("is read when the header says single density throughout, and the bytes are there once", () => {
    expect(read(new DMKDiskImage(dmk(0x50, [{ density: "single", doubled: false, sectors: SECTORS }])))).toEqual(written);
  });

  it("is read when the header says not to look at density", () => {
    expect(read(new DMKDiskImage(dmk(0x90, [{ density: "single", doubled: false, sectors: SECTORS }])))).toEqual(written);
  });

  it("is read when its track is double density, by the pointer's top bit", () => {
    expect(read(new DMKDiskImage(dmk(0x10, [{ density: "double", doubled: false, sectors: SECTORS }])))).toEqual(written);
  });

  it("is still read when it has single-density bytes once without saying so, as this converter used to write them", () => {
    expect(read(new DMKDiskImage(dmk(0x10, [{ density: "single", doubled: false, sectors: SECTORS }])))).toEqual(written);
  });

  it.each([
    ["twice over, in a single-density track", "single", true],
    ["once, in a double-density track", "double", false],
  ] as const)("takes a sector written to it %s, with the CRC of what is there now", (_how, density, doubled) => {
    // The data went in a byte at a time over doubled bytes, and the CRC after it stayed the old data's.
    const image = new DMKDiskImage(dmk(0x10, [{ density, doubled, sectors: SECTORS }]));
    const fresh = pattern(0x99);

    expect(image.writeSector(0, 1, fresh)).toBe(true);

    const reopened = new DMKDiskImage(image.toBytes());
    expect([...reopened.readSector(0, 1)!]).toEqual([...fresh]);
    expect([...reopened.readSector(0, 5)!]).toEqual([...SECTORS[2]!.data]);

    // As a controller checks a sector: the CRC run over the mark, the data and the two CRC bytes comes out zero.
    const bytes = image.toBytes();
    const step = doubled ? 2 : 1;
    const needle = [0xfb, ...fresh.subarray(0, 4)].flatMap((byte) => new Array<number>(step).fill(byte));
    const mark = bytes.findIndex((_, at) => needle.every((byte, offset) => bytes[at + offset] === byte));
    const field = Array.from({ length: 1 + 256 + 2 }, (_, index) => bytes[mark + index * step]!);
    expect(crc16(field, density === "double" ? crc16([0xa1, 0xa1, 0xa1]) : 0xffff)).toBe(0);
  });
});

describe("a DMK image written by the converter", () => {
  const jv1 = Uint8Array.from({ length: 3 * 10 * 256 }, (_, index) => (index * 5 + (index >> 8)) & 0xff);
  const converted = convertDisk(jv1, "jv1", "dmk");

  it("says it is single sided and single density, which is how its bytes are laid out", () => {
    // It said single sided only: a reader that goes by the format takes every other byte of such a track.
    expect(converted[4]).toBe(0x50);
  });

  it("reads back as the disk it was made from", () => {
    const image = new DMKDiskImage(converted);

    for (const [track, sector] of [[0, 0], [1, 4], [2, 9]] as const) {
      expect([track, sector, [...image.readSector(track, sector)!]]).toEqual([track, sector, [...jv1.subarray((track * 10 + sector) * 256, (track * 10 + sector + 1) * 256)]]);
    }
  });
});

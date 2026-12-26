/**
 * Write Track: the command a DOS formats a disk with.
 *
 * The WD1771 card answered it with Record Not Found, and the WD1793 the
 * same, so FORMAT could not format a disk made by New Disk, and no disk
 * could be laid out any other way than it came.
 *
 * As the FD179X data sheet has the command: it asks for a byte at once,
 * writes from one index pulse to the next, and what the program does not
 * send in time is written as zeroes. A track is 3125 bytes in single
 * density and 6250 in double, at a 5.25-inch disk's 300 turns a minute.
 */
import { blankDisk } from "@/tools/ide/lib/blank-disk";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { REVOLUTION_CYCLES, STATUS_BUSY, STATUS_DRQ, STATUS_LOST_DATA, STATUS_RNF, STATUS_WRITE_FAULT, STATUS_WRITE_PROT } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-fdc-base";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { WD1793 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1793";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { dmkImage, pattern } from "@/tools/ide/testing/disk-fixtures";
import { FM_LEAD_BYTES, FM_SECTOR_BYTES, fmFormat, mfmFormat } from "@/tools/ide/testing/format-streams";

beforeAll(registerAllPlugins);

const BASE = 0x37e0;
const COMMAND = BASE + 0x0c;
const SECTOR = BASE + 0x0e;
const DATA = BASE + 0x0f;
const WRITE_TRACK = 0xf4;
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const filled = (byte: number) => new Array<number>(256).fill(byte);

type Controller = WD1771 | WD1793;
const status = (fdc: Controller) => fdc.read(COMMAND)!;

function seek(fdc: Controller, track: number) {
  fdc.write(DATA, track);
  fdc.write(COMMAND, 0x10);
  fdc.tick(1_000_000);
}

/** Write Track as a DOS does it: a byte each time the controller asks, and filler once the layout has run out. How many it took. */
function writeTrack(fdc: Controller, stream: readonly number[], filler = 0xff): number {
  fdc.write(COMMAND, WRITE_TRACK);
  let sent = 0;
  while (status(fdc) & STATUS_DRQ) {
    fdc.write(DATA, stream[sent] ?? filler);
    if (++sent > 20_000) throw new Error("the controller never stopped asking");
  }
  return sent;
}

/** Read Sector, a byte at a time. Null where the controller has no data to give. */
function readSector(fdc: Controller, sector: number): number[] | null {
  fdc.write(SECTOR, sector);
  fdc.write(COMMAND, 0x88);
  fdc.tick(20_000);
  if (!(status(fdc) & STATUS_DRQ)) return null;
  return Array.from({ length: 256 }, () => fdc.read(DATA)!);
}

describe("Write Track on the WD1771", () => {
  function controller(image: Uint8Array = blankDisk("jv3", 35).data, format = "jv3") {
    const fdc = new WD1771("fdc", { start: BASE, size: 0x10 });
    fdc.loadDisk(0, image, format);
    fdc.write(BASE, 0x01);
    return fdc;
  }

  it("formats the track under the head of a blank JV3, and Read Sector then gives what was formatted", () => {
    const fdc = controller();
    seek(fdc, 3);

    writeTrack(fdc, fmFormat(3, TEN, { fill: (sector) => 0xa0 + sector }));

    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ | STATUS_LOST_DATA | STATUS_WRITE_FAULT | STATUS_RNF | STATUS_WRITE_PROT)).toBe(0);
    expect(readSector(fdc, 7)).toEqual(filled(0xa7));
    // The track beside it is as it was: blank.
    seek(fdc, 4);
    expect(readSector(fdc, 7)).toEqual(filled(0x00));
  });

  it("asks for a byte at once, and for a track's worth: 3125, with F7 standing for two", () => {
    const fdc = controller();

    fdc.write(COMMAND, WRITE_TRACK);
    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ)).toBe(STATUS_BUSY | STATUS_DRQ);
    fdc.write(COMMAND, 0xd0);

    expect(writeTrack(fdc, new Array<number>(4000).fill(0xff))).toBe(3125);
    expect(writeTrack(fdc, new Array<number>(4000).fill(0xf7))).toBe(1563);
  });

  it("lays the track out as it is told: sectors numbered from 1 replace those numbered from 0", () => {
    const fdc = controller();

    writeTrack(fdc, fmFormat(0, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], { fill: 0x5e }));

    expect(readSector(fdc, 10)).toEqual(filled(0x5e));
    expect(readSector(fdc, 0)).toBeNull();
    expect(status(fdc) & STATUS_RNF).toBe(STATUS_RNF);
  });

  it("formats a JV1's track with the ten sectors it has", () => {
    const fdc = controller(new Uint8Array(35 * 10 * 256).fill(0x11), "jv1");
    seek(fdc, 20);

    writeTrack(fdc, fmFormat(20, TEN, { fill: 0xe5 }));

    expect(status(fdc) & STATUS_WRITE_FAULT).toBe(0);
    expect(readSector(fdc, 9)).toEqual(filled(0xe5));
  });

  it("says the write failed where the image cannot hold the layout, and leaves the image as it was", () => {
    const image = new Uint8Array(35 * 10 * 256).fill(0x11);
    const fdc = controller(image, "jv1");

    writeTrack(fdc, fmFormat(0, [0, 1, 2, 3, 4]));

    expect(status(fdc) & (STATUS_BUSY | STATUS_WRITE_FAULT)).toBe(STATUS_WRITE_FAULT);
    expect(fdc.getDiskBytes(0)).toEqual(image);
    // The next command starts clean.
    expect(readSector(fdc, 0)).toEqual(filled(0x11));
    expect(status(fdc) & STATUS_WRITE_FAULT).toBe(0);
  });

  it("refuses a protected disk before it asks for a byte", () => {
    const image = blankDisk("jv3", 35).data;
    image[2901 * 3] = 0x00;
    const fdc = controller(image);

    fdc.write(COMMAND, WRITE_TRACK);

    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ | STATUS_WRITE_PROT)).toBe(STATUS_WRITE_PROT);
  });

  it("answers Record Not Found with no disk in the drive, as it did", () => {
    const fdc = new WD1771("fdc", { start: BASE, size: 0x10 });
    fdc.write(BASE, 0x01);

    fdc.write(COMMAND, WRITE_TRACK);

    expect(status(fdc)).toBe(STATUS_RNF);
  });

  it("ends with Lost Data a turn of the disk after the program stops sending, and keeps the sectors that were whole", () => {
    const fdc = controller();
    const stream = fmFormat(0, TEN, { fill: 0x77 });
    // Three sectors, and part of the fourth.
    const sent = FM_LEAD_BYTES + 3 * FM_SECTOR_BYTES + 100;

    fdc.write(COMMAND, WRITE_TRACK);
    for (const byte of stream.slice(0, sent)) fdc.write(DATA, byte);
    fdc.tick(REVOLUTION_CYCLES - 1);
    expect(status(fdc) & STATUS_BUSY).toBe(STATUS_BUSY);
    fdc.tick(1);

    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ | STATUS_LOST_DATA)).toBe(STATUS_LOST_DATA);
    expect(readSector(fdc, 2)).toEqual(filled(0x77));
    expect(readSector(fdc, 3)).toBeNull();
  });

  it("gives the program a whole turn for each byte, not one for the track", () => {
    const fdc = controller();
    fdc.write(COMMAND, WRITE_TRACK);

    for (let byte = 0; byte < 5; byte++) {
      fdc.tick(REVOLUTION_CYCLES - 1);
      fdc.write(DATA, 0xff);
    }

    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ | STATUS_LOST_DATA)).toBe(STATUS_BUSY | STATUS_DRQ);
  });

  it("writes nothing when no byte is sent at all", () => {
    const image = blankDisk("jv3", 35).data;
    const fdc = controller(image);

    fdc.write(COMMAND, WRITE_TRACK);
    fdc.tick(REVOLUTION_CYCLES);

    expect(status(fdc) & (STATUS_BUSY | STATUS_LOST_DATA)).toBe(STATUS_LOST_DATA);
    expect(fdc.getDiskBytes(0)).toEqual(image);
  });

  it("is given up at Force Interrupt, with nothing written", () => {
    const image = blankDisk("jv3", 35).data;
    const fdc = controller(image);
    fdc.write(COMMAND, WRITE_TRACK);
    for (const byte of fmFormat(0, [1, 2]).slice(0, 500)) fdc.write(DATA, byte);

    fdc.write(COMMAND, 0xd0);
    fdc.tick(REVOLUTION_CYCLES);

    // (After Force Interrupt the status is a head command's, where the Lost Data bit says Track 0.)
    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ)).toBe(0);
    expect(fdc.getDiskBytes(0)).toEqual(image);
    // And the data register is the data register again.
    expect(readSector(fdc, 0)).toEqual(filled(0x00));
  });
});

describe("Write Track on the WD1793", () => {
  const ONE_TO_TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  function controller(image: Uint8Array, format: string, latch: number) {
    const fdc = new WD1793("fdc", { start: BASE, size: 0x10 });
    fdc.loadDisk(0, image, format);
    fdc.write(BASE, latch);
    return fdc;
  }

  it("formats in double density on the side selected, and the image says so", () => {
    // Drive 0, side 1; bit 7 clear is double density.
    const fdc = controller(blankDisk("jv3", 35).data, "jv3", 0x01 | 0x10);
    seek(fdc, 2);

    writeTrack(fdc, mfmFormat(2, ONE_TO_TEN, { head: 1, fill: 0x5a }), 0x4e);

    expect(status(fdc) & (STATUS_BUSY | STATUS_WRITE_FAULT | STATUS_LOST_DATA)).toBe(0);
    expect(readSector(fdc, 10)).toEqual(filled(0x5a));
    const image = new JV3DiskImage(fdc.getDiskBytes(0)!);
    expect(image.sectors().filter((sector) => sector.track === 2 && sector.side === 1)).toEqual(
      ONE_TO_TEN.map((sector) => ({ track: 2, side: 1, sector, size: 256, doubleDensity: true, specialMark: false })),
    );
    // The track's first side is as it was.
    fdc.write(BASE, 0x01);
    expect(readSector(fdc, 0)).toEqual(filled(0x00));
  });

  it("asks for twice the bytes in double density that it does in single", () => {
    const double = controller(blankDisk("jv3", 35).data, "jv3", 0x01);
    const single = controller(blankDisk("jv3", 35).data, "jv3", 0x01 | 0x80);

    expect(writeTrack(double, [], 0x4e)).toBe(6250);
    expect(writeTrack(single, [], 0xff)).toBe(3125);
  });

  it("formats in single density when the latch says so, as the 1771 does", () => {
    const fdc = controller(blankDisk("jv3", 35).data, "jv3", 0x01 | 0x80);

    writeTrack(fdc, fmFormat(0, TEN, { fill: 0x33 }));

    expect(readSector(fdc, 4)).toEqual(filled(0x33));
    expect(new JV3DiskImage(fdc.getDiskBytes(0)!).sectors().filter((sector) => sector.track === 0).every((sector) => !sector.doubleDensity)).toBe(true);
  });

  it("keeps the track as written in a DMK, which Read Sector then reads", () => {
    const image = dmkImage(0x10, [0, 1].map((track) => ({ density: "double" as const, doubled: false, sectors: [{ track, sector: 1, data: pattern(track) }] })));
    const fdc = controller(image, "dmk", 0x01);
    seek(fdc, 1);

    writeTrack(fdc, mfmFormat(1, [1, 2, 3], { fill: 0x2d }), 0x4e);

    expect(status(fdc) & STATUS_WRITE_FAULT).toBe(0);
    expect(readSector(fdc, 3)).toEqual(filled(0x2d));
    expect(new DMKDiskImage(fdc.getDiskBytes(0)!).sectors().filter((sector) => sector.track === 1).map((sector) => sector.sector)).toEqual([1, 2, 3]);
  });

  it("still answers Read Address with an ID and its CRC", () => {
    const fdc = controller(blankDisk("jv3", 35).data, "jv3", 0x01);

    fdc.write(COMMAND, 0xc0);

    expect(status(fdc) & STATUS_DRQ).toBe(STATUS_DRQ);
    expect(Array.from({ length: 4 }, () => fdc.read(DATA))).toEqual([0, 0, 1, 1]);
  });
});

/*
 * Read Track: the whole track, gaps and marks and all, from one index pulse
 * to the next. Both cards answered it with Record Not Found.
 */
describe("Read Track", () => {
  const READ_TRACK = 0xe4;
  /** Read Track, a byte each time the controller offers one. */
  function readTrack(fdc: Controller): number[] {
    fdc.write(COMMAND, READ_TRACK);
    fdc.tick(20_000);
    const bytes: number[] = [];
    while (status(fdc) & STATUS_DRQ) {
      bytes.push(fdc.read(DATA)!);
      if (bytes.length > 20_000) throw new Error("the controller never stopped offering");
    }
    return bytes;
  }
  const at = (bytes: number[], wanted: number[]) => bytes.findIndex((_, i) => wanted.every((byte, j) => bytes[i + j] === byte));

  it("gives the 1771 a single-density track of the image's sectors, and then the command is done", () => {
    const fdc = new WD1771("fdc", { start: BASE, size: 0x10 });
    fdc.loadDisk(0, blankDisk("jv3", 35).data, "jv3");
    fdc.write(BASE, 0x01);
    seek(fdc, 3);
    writeTrack(fdc, fmFormat(3, TEN, { fill: (sector) => 0xa0 + sector }));

    fdc.write(COMMAND, READ_TRACK);
    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ)).toBe(STATUS_BUSY);
    fdc.write(COMMAND, 0xd0);
    const track = readTrack(fdc);

    expect(track).toHaveLength(3125);
    expect(status(fdc) & (STATUS_BUSY | STATUS_DRQ | STATUS_RNF)).toBe(0);
    for (const sector of TEN) {
      expect(at(track, [0xfe, 3, 0, sector, 1])).toBeGreaterThan(0);
      expect(at(track, [0xfb, ...filled(0xa0 + sector)])).toBeGreaterThan(0);
    }
  });

  it("gives the 1793 back the track it wrote to a DMK, byte for byte", () => {
    const image = dmkImage(0x10, [0, 1].map((track) => ({ density: "double" as const, doubled: false, sectors: [{ track, sector: 1, data: pattern(track) }] })));
    const fdc = new WD1793("fdc", { start: BASE, size: 0x10 });
    fdc.loadDisk(0, image, "dmk");
    fdc.write(BASE, 0x01);
    const stream = mfmFormat(0, [1, 2, 3], { fill: 0x2d });
    writeTrack(fdc, stream, 0x4e);

    const track = readTrack(fdc);

    expect(track).toHaveLength(6250);
    // What was sent, as the controller wrote it: A1 for F5, and the ID's CRC for F7.
    expect(at(track, [0xa1, 0xa1, 0xa1, 0xfe, 0, 0, 2, 1])).toBeGreaterThan(0);
    expect(at(track, [0xfb, ...filled(0x2d)])).toBeGreaterThan(0);
    expect(track.slice(0, 80)).toEqual(new Array(80).fill(0x4e));
  });

  it("answers Record Not Found with no disk in the drive, as it did", () => {
    const fdc = new WD1771("fdc", { start: BASE, size: 0x10 });
    fdc.write(BASE, 0x01);

    fdc.write(COMMAND, READ_TRACK);

    expect(status(fdc)).toBe(STATUS_RNF);
  });
});

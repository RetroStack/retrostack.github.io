/**
 * A write that goes to the side that is selected, to a sector that is there,
 * on a disk that may be written.
 *
 * The WD1793 kept the side its drive-select latch chose and passed it to
 * nothing: a disk image took a track and a sector. With side 1 selected a
 * read gave side 0's data, and a write went over side 0's sector. A write to
 * a sector the track does not have was taken, byte by byte, and dropped with
 * a clean status. And the write-protect bit was only ever cleared: a
 * protected image was written to.
 *
 * The files' own bytes are from the formats' documents (fetched): a JV3's
 * flags byte has its side in bit 4, and the byte after its table is FFH for
 * a writable disk and 00H for a protected one; a DMK's first byte is FFH for
 * a protected disk and 00H for a writable one, and bit 4 of its fifth says
 * it has one side.
 */
import { WD1793 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1793";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { STATUS_RNF, STATUS_WRITE_PROT } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-fdc-base";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";

beforeAll(registerAllPlugins);

const JV3_ENTRIES = 2901;
const JV3_HEADER = JV3_ENTRIES * 3 + 1;

/** A JV3 of 256-byte sectors, each filled with its own byte. */
function jv3(sectors: { track: number; sector: number; side: number; fill: number }[], writeProtect = 0xff): Uint8Array {
  const out = new Uint8Array(JV3_HEADER + sectors.length * 256);
  for (let i = 0; i < JV3_ENTRIES; i++) out.set([0xff, 0xff, 0xfc], i * 3);
  sectors.forEach((s, i) => {
    out.set([s.track, s.sector, s.side ? 0x10 : 0x00], i * 3);
    out.fill(s.fill, JV3_HEADER + i * 256, JV3_HEADER + (i + 1) * 256);
  });
  out[JV3_ENTRIES * 3] = writeProtect;
  return out;
}

const TRACK_LENGTH = 0x0c80;
/** A DMK with sector 1 on each side of each track, filled with a byte that says where it is. */
function dmk(options: { sides: 1 | 2; tracks: number; protect?: number }): Uint8Array {
  const out = new Uint8Array(16 + options.tracks * options.sides * TRACK_LENGTH);
  out.set([options.protect ?? 0x00, options.tracks, TRACK_LENGTH & 0xff, TRACK_LENGTH >> 8, options.sides === 1 ? 0x10 : 0x00]);
  for (let track = 0; track < options.tracks; track++) {
    for (let side = 0; side < options.sides; side++) {
      const start = 16 + (track * options.sides + side) * TRACK_LENGTH;
      out.set([0x80, 0x80], start); // one ID, double density, at 128
      // The ID says head 0 on both sides, as many disks' do: the side is where the track is.
      out.set([0xfe, track, 0, 1, 1, 0, 0, 0xfb], start + 128);
      out.fill(0xa0 + track * 2 + side, start + 136, start + 136 + 256);
    }
  }
  return out;
}

const two = () => jv3([
  { track: 0, sector: 1, side: 0, fill: 0x11 },
  { track: 0, sector: 1, side: 1, fill: 0x22 },
  { track: 0, sector: 2, side: 1, fill: 0x33 },
]);

describe("a disk image's two sides", () => {
  it("are two sectors in a JV3, by the side in each one's flags", () => {
    const disk = new JV3DiskImage(two());

    expect(disk.readSector(0, 1)![0]).toBe(0x11);
    expect(disk.readSector(0, 1, 0)![0]).toBe(0x11);
    expect(disk.readSector(0, 1, 1)![0]).toBe(0x22);
    // Only on side 1.
    expect(disk.readSector(0, 2, 0)).toBeNull();
    expect(disk.readSector(0, 2, 1)![0]).toBe(0x33);
  });

  it("are written apart in a JV3", () => {
    const disk = new JV3DiskImage(two());

    expect(disk.writeSector(0, 1, new Uint8Array(256).fill(0x77), 1)).toBe(true);
    expect([disk.readSector(0, 1, 0)![0], disk.readSector(0, 1, 1)![0]]).toEqual([0x11, 0x77]);
    expect(disk.writeSector(0, 2, new Uint8Array(256).fill(0x88), 0)).toBe(false);
  });

  it("are two tracks in a DMK, by where each is in the file", () => {
    const disk = new DMKDiskImage(dmk({ sides: 2, tracks: 2 }));

    expect([disk.readSector(0, 1, 0)![0], disk.readSector(0, 1, 1)![0]]).toEqual([0xa0, 0xa1]);
    expect([disk.readSector(1, 1, 0)![0], disk.readSector(1, 1, 1)![0]]).toEqual([0xa2, 0xa3]);
    expect(disk.writeSector(1, 1, new Uint8Array(256).fill(0x55), 1)).toBe(true);
    expect([disk.readSector(1, 1, 0)![0], disk.readSector(1, 1, 1)![0]]).toEqual([0xa2, 0x55]);
  });

  it("are one where the image has one: side 1 has no sectors", () => {
    const single = new DMKDiskImage(dmk({ sides: 1, tracks: 2 }));
    const jv1 = new JV1DiskImage(new Uint8Array(35 * 10 * 256));

    expect(single.readSector(1, 1, 0)![0]).toBe(0xa2);
    expect(single.readSector(1, 1, 1)).toBeNull();
    expect(single.writeSector(1, 1, new Uint8Array(256), 1)).toBe(false);
    expect(jv1.readSector(0, 0, 1)).toBeNull();
    expect(jv1.writeSector(0, 0, new Uint8Array(256), 1)).toBe(false);
  });
});

describe("whether an image may be written", () => {
  it("is the byte after a JV3's table: 00H is protected, FFH is not", () => {
    expect(new JV3DiskImage(jv3([{ track: 0, sector: 0, side: 0, fill: 0 }], 0x00)).writeProtected).toBe(true);
    expect(new JV3DiskImage(jv3([{ track: 0, sector: 0, side: 0, fill: 0 }], 0xff)).writeProtected).toBe(false);
  });

  it("is a DMK's first byte: FFH is protected, 00H is not", () => {
    expect(new DMKDiskImage(dmk({ sides: 1, tracks: 1, protect: 0xff })).writeProtected).toBe(true);
    expect(new DMKDiskImage(dmk({ sides: 1, tracks: 1, protect: 0x00 })).writeProtected).toBe(false);
  });

  it("is always so for a JV1, which has nowhere to say otherwise", () => {
    expect(new JV1DiskImage(new Uint8Array(2560)).writeProtected).toBe(false);
  });
});

describe("the WD1793", () => {
  const BASE = 0x37e0;
  /** Drive 0, double density, and the side given: bit 4 of the latch. */
  const select = (fdc: WD1793, side: number) => fdc.write(BASE, 0x01 | (side ? 0x10 : 0));
  const status = (fdc: WD1793) => fdc.read(BASE + 0x0c)!;
  function controller(image: Uint8Array, format: string): WD1793 {
    const fdc = new WD1793("fdc", { start: BASE, size: 0x10 });
    fdc.loadDisk(0, image, format);
    return fdc;
  }
  /** Read sector `sector` of the track under the head; null when the controller found none. */
  function readSector(fdc: WD1793, sector: number): number[] | null {
    fdc.write(BASE + 0x0e, sector);
    fdc.write(BASE + 0x0c, 0x88);
    fdc.tick(100_000);
    if (status(fdc) & STATUS_RNF) return null;
    return Array.from({ length: 256 }, () => fdc.read(BASE + 0x0f)!);
  }
  /** Write a sector of `fill`; the status once the command is over, and how many bytes it asked for. */
  function writeSector(fdc: WD1793, sector: number, fill: number): { status: number; taken: number } {
    fdc.write(BASE + 0x0e, sector);
    fdc.write(BASE + 0x0c, 0xa8);
    fdc.tick(100_000);
    let taken = 0;
    while (status(fdc) & 0x02 && taken < 300) {
      fdc.write(BASE + 0x0f, fill);
      taken++;
    }
    return { status: status(fdc), taken };
  }
  const saved = (fdc: WD1793) => fdc.getDiskBytes(0)!;

  // Each format can be written out as the file it is, and nothing asked: this suite reached into the controller for it.
  it("gives a drive's disk as the file it is now, and nothing for a drive without one", () => {
    const fdc = controller(two(), "jv3");
    select(fdc, 1);
    writeSector(fdc, 1, 0x99);

    expect(new JV3DiskImage(fdc.getDiskBytes(0)!).readSector(0, 1, 1)![0]).toBe(0x99);
    expect(fdc.getDiskBytes(1)).toBeNull();
    expect(fdc.getDiskBytes(9)).toBeNull();
  });

  it("reads the side its latch selects", () => {
    const fdc = controller(two(), "jv3");

    select(fdc, 0);
    expect(readSector(fdc, 1)![0]).toBe(0x11);
    select(fdc, 1);
    expect(readSector(fdc, 1)![0]).toBe(0x22);
  });

  it("writes the side its latch selects, and leaves the other as it was", () => {
    const fdc = controller(two(), "jv3");
    select(fdc, 1);

    expect(writeSector(fdc, 1, 0x99)).toEqual({ status: 0x00, taken: 256 });

    const image = new JV3DiskImage(saved(fdc));
    expect([image.readSector(0, 1, 0)![0], image.readSector(0, 1, 1)![0]]).toEqual([0x11, 0x99]);
  });

  it("finds no record on the second side of a disk that has one", () => {
    const fdc = controller(dmk({ sides: 1, tracks: 2 }), "dmk");
    select(fdc, 1);

    expect(readSector(fdc, 1)).toBeNull();
    // Not asked for a byte, and not written anywhere.
    expect(writeSector(fdc, 1, 0x99)).toEqual({ status: STATUS_RNF, taken: 0 });
    expect(new DMKDiskImage(saved(fdc)).readSector(0, 1, 0)![0]).toBe(0xa0);
  });

  it("finds no record for a write to a sector the track does not have, where it took the bytes and dropped them", () => {
    // The track has sectors 1 and 5. A write to sector 3 was accepted, all 256 bytes of it, and ended clean.
    const fdc = controller(jv3([{ track: 0, sector: 1, side: 0, fill: 0x11 }, { track: 0, sector: 5, side: 0, fill: 0x55 }]), "jv3");
    select(fdc, 0);

    expect(writeSector(fdc, 3, 0x99)).toEqual({ status: STATUS_RNF, taken: 0 });
    expect(writeSector(fdc, 5, 0x99)).toEqual({ status: 0x00, taken: 256 });
  });

  it("refuses to write a protected disk, and says it is protected", () => {
    const fdc = controller(jv3([{ track: 0, sector: 1, side: 0, fill: 0x11 }], 0x00), "jv3");
    select(fdc, 0);

    expect(writeSector(fdc, 1, 0x99)).toEqual({ status: STATUS_WRITE_PROT, taken: 0 });
    expect(new JV3DiskImage(saved(fdc)).readSector(0, 1)![0]).toBe(0x11);
    // It is still read.
    expect(readSector(fdc, 1)![0]).toBe(0x11);
  });

  it("writes a disk that is not protected, as before", () => {
    const fdc = controller(dmk({ sides: 2, tracks: 1, protect: 0x00 }), "dmk");
    select(fdc, 0);

    expect(writeSector(fdc, 1, 0x42)).toEqual({ status: 0x00, taken: 256 });
    expect(new DMKDiskImage(saved(fdc)).readSector(0, 1, 0)![0]).toBe(0x42);
  });
});

describe("the WD1771", () => {
  it("has one side, and reads and writes it", () => {
    const fdc = new WD1771("fdc", { start: 0x37e0, size: 0x10 });
    fdc.loadDisk(0, two(), "jv3");
    fdc.write(0x37e0, 0x01);
    fdc.write(0x37ee, 1);
    fdc.write(0x37ec, 0x88);
    fdc.tick(100_000);

    expect(fdc.read(0x37ef)).toBe(0x11);
  });
});

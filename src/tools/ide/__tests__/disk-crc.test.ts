/**
 * The CRC a floppy carries after every ID field and every sector's data.
 *
 * It is the CCITT one: polynomial 1021H, started at FFFFH, the high bit of
 * each byte first, and stored high byte first. On a single-density track it
 * runs over the address mark and what follows it; on a double-density one the
 * three A1 sync bytes before the mark are counted too.
 */
import { convertDisk } from "@/tools/ide/lib/disk-converter/convert";
import { crc16, dataCrc, idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";
import { WD1793 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1793";

describe("the floppy CRC", () => {
  it("is CRC-16/CCITT started at FFFF: 29B1 for the digits 1 to 9", () => {
    // The catalogue's check value for this CRC.
    expect(crc16([..."123456789"].map((ch) => ch.charCodeAt(0)))).toBe(0x29b1);
  });

  it("stands at CDB4 after the three sync bytes of a double-density mark", () => {
    // The value every MFM controller presets to.
    expect(crc16([0xa1, 0xa1, 0xa1])).toBe(0xcdb4);
  });

  it("covers the mark alone in single density, and the sync bytes before it in double", () => {
    const id = [5, 0, 3, 1];

    expect(idCrc(id, false)).toBe(crc16([0xfe, ...id]));
    expect(idCrc(id, true)).toBe(crc16([0xa1, 0xa1, 0xa1, 0xfe, ...id]));
    expect(dataCrc(0xfb, new Uint8Array([1, 2, 3]), false)).toBe(crc16([0xfb, 1, 2, 3]));
    expect(dataCrc(0xfb, new Uint8Array([1, 2, 3]), true)).toBe(crc16([0xa1, 0xa1, 0xa1, 0xfb, 1, 2, 3]));
  });

  it("comes out zero over a field and its own CRC, which is how a controller checks one", () => {
    const field = [0xfe, 5, 0, 3, 1];
    const crc = crc16(field);

    expect(crc16([...field, crc >> 8, crc & 0xff])).toBe(0);
  });
});

describe("a DMK image written by the converter", () => {
  const TRACKS = 3;
  const jv1 = new Uint8Array(TRACKS * 10 * 256).map((_, index) => (index * 7 + (index >> 8)) & 0xff);
  const dmk = convertDisk(jv1, "jv1", "dmk");
  const trackLength = dmk[2]! | (dmk[3]! << 8);

  /** Where each sector's ID address mark is, from the track's table of them. */
  const idams = (track: number) => {
    const start = 16 + track * trackLength;
    return Array.from({ length: 10 }, (_, sector) => start + ((dmk[start + sector * 2]! | (dmk[start + sector * 2 + 1]! << 8)) & 0x3fff));
  };

  it("carries the CRC of each ID field after it, high byte first", () => {
    // Both bytes were zero: a controller that checks the field reads every sector as bad.
    for (let track = 0; track < TRACKS; track++) {
      for (const at of idams(track)) {
        const field = [...dmk.subarray(at, at + 5)];
        expect(field[0]).toBe(0xfe);
        expect([dmk[at + 5], dmk[at + 6]]).toEqual([crc16(field) >> 8, crc16(field) & 0xff]);
      }
    }
  });

  it("carries the CRC of each sector's data after it", () => {
    // Nothing was written there at all.
    const at = idams(1)[4]!;
    const mark = dmk.indexOf(0xfb, at + 7);
    const data = dmk.subarray(mark + 1, mark + 1 + 256);
    const crc = dataCrc(0xfb, data, false);

    expect([...data]).toEqual([...jv1.subarray((1 * 10 + 4) * 256, (1 * 10 + 5) * 256)]);
    expect([dmk[mark + 257], dmk[mark + 258]]).toEqual([crc >> 8, crc & 0xff]);
    expect(crc).not.toBe(0);
  });
});

describe("the WD1793's Read Address", () => {
  const BASE = 0x37e0;
  const read = (density: "single" | "double") => {
    const fdc = new WD1793("fdc", { start: "0x37E0", size: 16 });
    fdc.loadDisk(0, new Uint8Array(35 * 10 * 256), "jv1");
    fdc.write(BASE, density === "single" ? 0x81 : 0x01); // drive 0, and the density
    fdc.write(BASE + 0x0f, 7);
    fdc.write(BASE + 0x0c, 0x10); // seek to track 7
    fdc.tick(1_000_000);
    fdc.write(BASE + 0x0e, 3);
    fdc.write(BASE + 0x0c, 0xc0); // read address
    return Array.from({ length: 6 }, () => fdc.read(BASE + 0x0f)!);
  };

  it.each(["single", "double"] as const)("ends the ID field with its CRC in %s density", (density) => {
    // Two zero bytes stood there: software that checks the field it read saw a CRC error on every one.
    const [track, side, sector, length, high, low] = read(density);
    const crc = idCrc([track!, side!, sector!, length!], density === "double");

    expect([track, side, sector]).toEqual([7, 0, 3]);
    expect([high, low]).toEqual([crc >> 8, crc & 0xff]);
  });
});

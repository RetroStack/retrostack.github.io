/**
 * A track as Write Track lays it down, from the bytes a program sends.
 *
 * The controller does not write those bytes as they come. The FD179X data
 * sheet's table for Write Track, in double density: F5 writes the sync byte
 * A1 and starts the CRC, F6 writes C2, F7 writes the two bytes of the CRC,
 * and the rest are written as they are. In single density there are no sync
 * bytes: the marks themselves, F8 to FB and FE, start the CRC.
 */
import { dataCrc, idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";
import { writtenTrack } from "@/tools/ide/lib/core/emulator/disk/track-format";
import type { WrittenSector } from "@/tools/ide/lib/core/emulator/disk/types";
import { fmFormat, mfmFormat } from "@/tools/ide/testing/format-streams";

/** Bytes to a track: a 5.25-inch disk's turn at 125 and at 250 kbit/s. */
const FM = 3125;
const MFM = 6250;
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
/** A sector as its ID and its mark say it is, without its data. */
const idOf = ({ track, head, sector, sizeCode, size, mark }: WrittenSector) => ({ track, head, sector, sizeCode, size, mark });
const hi = (crc: number) => crc >> 8;
const lo = (crc: number) => crc & 0xff;

describe("a single-density track as Write Track lays it down", () => {
  it("writes an ID's CRC where the program sent F7: over the mark and the four bytes after it", () => {
    const track = writtenTrack([0x00, 0xfe, 5, 0, 3, 1, 0xf7, 0xff], false, FM);

    const crc = idCrc([5, 0, 3, 1], false);
    expect([...track.raw.slice(0, 9)]).toEqual([0x00, 0xfe, 5, 0, 3, 1, hi(crc), lo(crc), 0xff]);
    expect(track.idMarks).toEqual([1]);
  });

  it("writes the CRC of a sector's data the same way: over the data mark and the data", () => {
    const data = new Array<number>(128).fill(0x5a);

    const track = writtenTrack([0xfe, 0, 0, 0, 0, 0xf7, 0xfb, ...data, 0xf7], false, FM);

    const crc = dataCrc(0xfb, data, false);
    // The ID is seven bytes with its CRC; the mark, the data, then the data's CRC.
    expect([...track.raw.slice(7 + 1 + 128, 7 + 1 + 128 + 2)]).toEqual([hi(crc), lo(crc)]);
  });

  it("finds each sector: its ID, its data mark and its data", () => {
    const track = writtenTrack(fmFormat(7, TEN, { fill: (sector) => 0x30 + sector }), false, FM);

    expect(track.sectors.map(idOf)).toEqual(TEN.map((sector) => ({ track: 7, head: 0, sector, sizeCode: 1, size: 256, mark: 0xfb })));
    expect([...track.sectors[4]!.data]).toEqual(new Array(256).fill(0x34));
    expect(track.raw).toHaveLength(FM);
    expect(track.idMarks.map((at) => track.raw[at])).toEqual(new Array(10).fill(0xfe));
    expect(track.doubleDensity).toBe(false);
  });

  it.each([
    [0, 128],
    [1, 256],
    [2, 512],
    [3, 1024],
  ])("takes a sector's length from its ID: code %i is %i bytes", (sizeCode, size) => {
    const [sector] = writtenTrack(fmFormat(0, [1], { sizeCode, fill: 0x11 }), false, FM).sectors;

    expect(sector).toMatchObject({ sizeCode, size });
    expect(sector!.data).toHaveLength(size);
  });

  it.each([0xf8, 0xf9, 0xfa, 0xfb])("carries the data mark a sector was given: the 1771 writes four, and %s is one", (mark) => {
    expect(writtenTrack(fmFormat(17, [0], { mark }), false, FM).sectors[0]!.mark).toBe(mark);
  });

  it("leaves out an ID that no data follows, and a sector the track has no room for", () => {
    // An ID, then another with its data: the first has none of its own.
    const orphan = writtenTrack([0xfe, 1, 0, 9, 1, 0xf7, ...fmFormat(1, [2])], false, FM);
    expect(orphan.sectors.map((sector) => sector.sector)).toEqual([2]);
    expect(orphan.idMarks).toHaveLength(2);

    // Four sectors of 1024 bytes are more than a track: the last runs off its end.
    const crowded = writtenTrack(fmFormat(1, [0, 1, 2, 3], { sizeCode: 3 }), false, FM);
    expect(crowded.sectors.map((sector) => sector.sector)).toEqual([0, 1]);
  });

  it("writes zeroes where the program sent nothing more, and no more than the track holds", () => {
    expect([...writtenTrack([0xff, 0xff], false, FM).raw.slice(0, 4)]).toEqual([0xff, 0xff, 0x00, 0x00]);

    const long = writtenTrack(new Array<number>(4000).fill(0xff), false, FM);
    expect(long.raw).toHaveLength(FM);
    expect(long.raw[FM - 1]).toBe(0xff);
  });
});

describe("a double-density track as Write Track lays it down", () => {
  it("writes A1 for F5 and C2 for F6, and runs the CRC from the first A1", () => {
    const track = writtenTrack([0x4e, 0xf6, 0xf6, 0xf6, 0xfc, 0x00, 0xf5, 0xf5, 0xf5, 0xfe, 9, 1, 4, 1, 0xf7], true, MFM);

    const crc = idCrc([9, 1, 4, 1], true);
    expect([...track.raw.slice(0, 16)]).toEqual([0x4e, 0xc2, 0xc2, 0xc2, 0xfc, 0x00, 0xa1, 0xa1, 0xa1, 0xfe, 9, 1, 4, 1, hi(crc), lo(crc)]);
    expect(track.idMarks).toEqual([9]);
  });

  it("takes FE and FB for marks only after the sync bytes: anywhere else they are data", () => {
    const track = writtenTrack([0xfe, 1, 0, 2, 1, 0xf7, 0xfb, ...new Array<number>(256).fill(0), 0xf7], true, MFM);

    expect(track.idMarks).toEqual([]);
    expect(track.sectors).toEqual([]);
  });

  it("finds each sector of a track laid out as the data sheet lays out System 34, CRCs and all", () => {
    const track = writtenTrack(mfmFormat(12, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], { head: 1, fill: 0x6d }), true, MFM);

    expect(track.sectors.map(idOf)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sector) => ({ track: 12, head: 1, sector, sizeCode: 1, size: 256, mark: 0xfb })),
    );
    expect(track.doubleDensity).toBe(true);
    // The first sector's ID on the disk: three A1, the mark, the ID and its CRC.
    const at = track.idMarks[0]!;
    const crc = idCrc([12, 1, 1, 1], true);
    expect([...track.raw.slice(at - 3, at + 7)]).toEqual([0xa1, 0xa1, 0xa1, 0xfe, 12, 1, 1, 1, hi(crc), lo(crc)]);
    // And after its data, the data's.
    const dataAt = track.raw.indexOf(0xfb, at + 7) + 1;
    const check = dataCrc(0xfb, new Array<number>(256).fill(0x6d), true);
    expect([...track.raw.slice(dataAt + 256, dataAt + 258)]).toEqual([hi(check), lo(check)]);
  });
});

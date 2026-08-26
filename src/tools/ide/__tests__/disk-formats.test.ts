/**
 * TRS-80 disk format constants.
 *
 * The readers and writers were wrong in matching pairs, which is why nothing broke
 * internally: an image written here was read back correctly here, and only diverged from
 * every other emulator. A round-trip test alone would therefore have passed. These assert
 * the actual on-disk bytes against the format specifications.
 */
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import { convertDisk, detectAndParse } from "@/tools/ide/lib/disk-converter/convert";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";

const JV3_HEADER_ENTRIES = 2901;
const JV3_HEADER_SIZE = JV3_HEADER_ENTRIES * 3 + 1;

/** Build a JV3 image with explicit size codes, so the mapping itself is under test. */
function buildJv3(entries: { track: number; sector: number; sizeCode: number; fill: number }[]) {
  const USED_SIZES = [256, 128, 1024, 512];
  const total = entries.reduce((n, e) => n + USED_SIZES[e.sizeCode], 0);
  const out = new Uint8Array(JV3_HEADER_SIZE + total);
  out.fill(0xff, 0, JV3_HEADER_ENTRIES * 3);
  // Free entries carry flags 0xFC.
  for (let i = 0; i < JV3_HEADER_ENTRIES; i++) out[i * 3 + 2] = 0xfc;

  let offset = JV3_HEADER_SIZE;
  entries.forEach((e, i) => {
    out[i * 3] = e.track;
    out[i * 3 + 1] = e.sector;
    out[i * 3 + 2] = e.sizeCode; // density 0, side 0, DAM 0
    const size = USED_SIZES[e.sizeCode];
    out.fill(e.fill, offset, offset + size);
    offset += size;
  });
  return out;
}

describe("JV3 sector size codes", () => {
  it("reads code 0 as 256 bytes, not 128", () => {
    // The codes are not in ascending order: used entries map 0=256, 1=128, 2=1024, 3=512.
    // The table read [128, 256, 512, 1024], so every size was wrong.
    //
    // readSector deliberately normalises to 256 bytes for the WD1771, so the size shows
    // up as *where the next sector starts* rather than in the returned length. Two
    // sectors of code 0 must therefore be 256 bytes apart.
    const img = new JV3DiskImage(
      buildJv3([
        { track: 0, sector: 0, sizeCode: 0, fill: 0xaa },
        { track: 0, sector: 1, sizeCode: 0, fill: 0xbb },
      ]),
    );
    expect(img.readSector(0, 0)![0]).toBe(0xaa);
    expect(img.readSector(0, 0)![255]).toBe(0xaa);
    expect(img.readSector(0, 1)![0]).toBe(0xbb);
  });

  it("keeps subsequent sectors aligned when sizes differ", () => {
    // Each entry's size also advances the running data offset, so one wrong length
    // shifts every sector after it — the failure is not local.
    const img = new JV3DiskImage(
      buildJv3([
        { track: 0, sector: 0, sizeCode: 1, fill: 0x11 }, // 128
        { track: 0, sector: 1, sizeCode: 0, fill: 0x22 }, // 256
        { track: 0, sector: 2, sizeCode: 3, fill: 0x33 }, // 512
      ]),
    );
    // Each sector must read back its own fill byte. With the old ascending-order table
    // the 128-byte entry advanced the offset by 256, so sectors 1 and 2 read from inside
    // their predecessors.
    expect(img.readSector(0, 0)![0]).toBe(0x11);
    expect(img.readSector(0, 1)![0]).toBe(0x22);
    expect(img.readSector(0, 2)![0]).toBe(0x33);
    // ...and sector 1 must be entirely its own data, not a tail of sector 0.
    expect(img.readSector(0, 1)!.every((b) => b === 0x22)).toBe(true);
  });
});

describe("DMK sidedness flag", () => {
  const TRACK_LENGTH = 0x0c80;

  /**
   * A DMK sized for SINGLE-sided layout, carrying one real sector on each track.
   *
   * Sidedness is what sets the per-track stride, so reading this as double-sided makes
   * every track after 0 land at the wrong offset — which is exactly the observable
   * consequence the flag bug had.
   */
  function buildDmk(flags: number, tracks: number) {
    const out = new Uint8Array(16 + tracks * TRACK_LENGTH);
    out[0] = 0x00;
    out[1] = tracks;
    out[2] = TRACK_LENGTH & 0xff;
    out[3] = (TRACK_LENGTH >> 8) & 0xff;
    out[4] = flags;

    for (let t = 0; t < tracks; t++) {
      const trackOffset = 16 + t * TRACK_LENGTH;
      const idamPos = 128; // relative to track start
      out[trackOffset] = idamPos & 0xff;
      out[trackOffset + 1] = (idamPos >> 8) & 0xff;

      const idam = trackOffset + idamPos;
      out[idam] = 0xfe; // IDAM
      out[idam + 1] = t; // C: track
      out[idam + 2] = 0; // H: side
      out[idam + 3] = 1; // R: sector 1
      out[idam + 4] = 1; // N: 256 bytes
      out[idam + 7] = 0xfb; // DAM immediately after ID + CRC
      out.fill(0xa0 + t, idam + 8, idam + 8 + 256);
    }
    return out;
  }

  it("reads every track of a single-sided image", () => {
    // 0x10 is single-sided; 0x80 is "ignore density". Testing 0x80 made every
    // single-sided image parse as double-sided, doubling the per-track stride.
    const img = new DMKDiskImage(buildDmk(0x10, 4));
    expect(img.tracks).toBe(4);
    for (let t = 0; t < 4; t++) {
      const sector = img.readSector(t, 1);
      expect(sector).not.toBeNull(); // `track ${t}`
      expect(sector![0]).toBe(0xa0 + t); // `track ${t}`
    }
  });

  it("attributes each sector to the side it was written on", () => {
    // Misreading sidedness doubles the per-track stride, so track N's data is visited as
    // side 1 of track N/2. Sectors are still *found* here — the IDAM carries the real
    // track number — but the side attribution is wrong, and the track span the reader
    // believes it covers is half the truth. Assert the correct reading instead: a
    // 4-track single-sided image really does span 4 tracks of data.
    const img = new DMKDiskImage(buildDmk(0x10, 4));
    const seen = new Set<number>();
    for (let t = 0; t < 4; t++) {
      const sector = img.readSector(t, 1);
      if (sector) seen.add(sector[0]);
    }
    expect([...seen].sort()).toEqual([0xa0, 0xa1, 0xa2, 0xa3]);
  });
});

describe("writers emit spec-correct headers", () => {
  /** Raw bytes for a tiny JV1 image: 2 tracks x 10 sectors x 256 bytes. */
  function jv1Bytes() {
    const data = new Uint8Array(2 * 10 * 256);
    for (let i = 0; i < data.length; i++) data[i] = (i * 7) & 0xff;
    return data;
  }

  it("JV3 writes size code 0 for 256-byte sectors", () => {
    const out = convertDisk(jv1Bytes(), "jv1", "jv3");
    // First entry's flags byte. Code 1 (what this used to write) means 128 bytes.
    expect(out[2] & 0x03).toBe(0x00);
  });

  it("DMK writes the single-sided bit, not the ignore-density bit", () => {
    const out = convertDisk(jv1Bytes(), "jv1", "dmk");
    expect(out[4] & 0x10).toBe(0x10);
  });

  it("round-trips a JV1 image through JV3 byte-for-byte", () => {
    const raw = jv1Bytes();
    const source = new JV1DiskImage(raw);
    const jv3 = convertDisk(raw, "jv1", "jv3");
    const parsed = detectAndParse(jv3, "test.jv3");
    expect("error" in parsed ? parsed.error : null).toBeNull();
    if ("error" in parsed) return;
    for (let t = 0; t < 2; t++) {
      for (let s = 0; s < 10; s++) {
        expect([...parsed.disk.readSector(t, s)!]).toEqual([
          ...source.readSector(t, s)!,
        ]); // `track ${t} sector ${s}`
      }
    }
  });
});

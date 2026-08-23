/**
 * Reproducers for the Intel HEX export 64 KB boundary defect.
 *
 * A data record's address field is 16 bits; bytes past 0xFFFF need an
 * Extended Linear Address record first. The exporter checked only the
 * record's START address, so a record beginning at e.g. 0xFFF0 with 24
 * bytes per line carried its last 8 bytes past the segment end - a
 * conforming reader wraps those onto 0x0000. Our own importer reads
 * addresses linearly, which hid the defect in round trips.
 */

import { toIntelHex } from "@/tools/binary-editor/lib/export/intelHex";
import { parseIntelHex } from "@/tools/binary-editor/lib/import/intelHex";

/** Parse the data records of a HEX string: [{ address, length, ela }] */
function dataRecords(hex: string) {
  let ela = 0;
  const records: { address: number; length: number; ela: number }[] = [];
  for (const line of hex.trim().split("\n")) {
    const length = parseInt(line.slice(1, 3), 16);
    const address = parseInt(line.slice(3, 7), 16);
    const type = parseInt(line.slice(7, 9), 16);
    if (type === 0x04) {
      ela = parseInt(line.slice(9, 13), 16);
    } else if (type === 0x00) {
      records.push({ address, length, ela });
    }
  }
  return records;
}

describe("toIntelHex 64 KB segmentation", () => {
  it("never lets a data record cross the 64 KB boundary", () => {
    // 40 bytes starting at 0xFFF0 with 24 bytes/line: the first record must
    // stop at the segment end even though 24 bytes would fit the data.
    const data = new Uint8Array(40).map((_, i) => i + 1);
    const hex = toIntelHex(data, { startAddress: 0xfff0, bytesPerLine: 24 });

    for (const record of dataRecords(hex)) {
      expect(record.address + record.length).toBeLessThanOrEqual(0x10000);
    }
  });

  it("emits the extended linear address record before the wrapped bytes", () => {
    const data = new Uint8Array(40).map((_, i) => i + 1);
    const hex = toIntelHex(data, { startAddress: 0xfff0, bytesPerLine: 24 });

    const records = dataRecords(hex);
    // First record: 16 bytes filling 0xFFF0..0xFFFF under ELA 0.
    expect(records[0]).toEqual({ address: 0xfff0, length: 16, ela: 0 });
    // The remaining 24 bytes live under ELA 1, starting at 0x0000.
    expect(records[1]).toEqual({ address: 0x0000, length: 24, ela: 1 });
    expect(records).toHaveLength(2);
  });

  it("emits every byte exactly once when records are clamped", () => {
    const data = new Uint8Array(100).map((_, i) => (i * 7) % 256);
    const hex = toIntelHex(data, { startAddress: 0xffe1, bytesPerLine: 24 });

    const total = dataRecords(hex).reduce((sum, r) => sum + r.length, 0);
    expect(total).toBe(100);

    // Round-trip through our own importer: same bytes, same start address.
    const parsed = parseIntelHex(hex);
    expect(parsed.startAddress).toBe(0xffe1);
    expect(Array.from(parsed.data)).toEqual(Array.from(data));
  });

  it("keeps the plain path untouched below the boundary", () => {
    const data = new Uint8Array(64).map((_, i) => i);
    const hex = toIntelHex(data, { startAddress: 0x1000, bytesPerLine: 16 });

    const records = dataRecords(hex);
    expect(records).toHaveLength(4);
    expect(records.every((r) => r.ela === 0)).toBe(true);
    expect(records[0]).toEqual({ address: 0x1000, length: 16, ela: 0 });
  });
});

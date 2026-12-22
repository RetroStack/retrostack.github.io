/**
 * The Motorola S-record writer, and the reader defect it exposes.
 *
 * Every emitted line is verified with a checksum routine written here rather
 * than with the module's own `calculateChecksum`. A test that reuses the
 * implementation's arithmetic proves the two agree with each other, not that
 * either agrees with the format.
 */
import { getSRecordExtension, getSRecordMimeType, SRecordRangeError, sRecordFormatFor, sRecordRangeProblem, toSRecord } from "../sRecord";
import { parseSRecord } from "@/tools/binary-editor/lib/import/sRecord";

/** Independent checksum: one's complement of the low byte of the sum. */
function expectedChecksum(payloadHex: string): string {
  let sum = 0;
  for (let i = 0; i < payloadHex.length; i += 2) {
    sum += parseInt(payloadHex.slice(i, i + 2), 16);
  }
  return (~sum & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

/** Split a record into its type, byte count, and the rest. */
function parts(line: string) {
  return {
    type: line.slice(0, 2),
    byteCount: parseInt(line.slice(2, 4), 16),
    payload: line.slice(2, line.length - 2),
    checksum: line.slice(-2),
  };
}

function lines(text: string): string[] {
  return text.trim().split("\n");
}

function ramp(length: number, start = 0): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = (start + i) & 0xff;
  return data;
}

describe("record structure", () => {
  it("ends every file with an EOF record", () => {
    const emitted = lines(toSRecord(ramp(4)));
    expect(emitted[emitted.length - 1].slice(0, 2)).toBe("S9");
  });

  it.each([
    ["S19", "S1", "S9"],
    ["S28", "S2", "S8"],
    ["S37", "S3", "S7"],
  ] as const)("%s writes %s data records and an %s terminator", (format, data, eof) => {
    const emitted = lines(toSRecord(ramp(4), { format }));
    expect(emitted[0].slice(0, 2)).toBe(data);
    expect(emitted[emitted.length - 1].slice(0, 2)).toBe(eof);
  });

  it.each([
    ["S19", 4],
    ["S28", 6],
    ["S37", 8],
  ] as const)("%s carries a %s-character address", (format, hexDigits) => {
    const [record] = lines(toSRecord(ramp(2), { format, startAddress: 0x10 }));
    expect(record.slice(4, 4 + hexDigits)).toBe("0".repeat(hexDigits - 2) + "10");
  });

  it("counts the address, the data and the checksum in the byte count", () => {
    const [record] = lines(toSRecord(ramp(4), { format: "S37" }));
    // 4 address bytes + 4 data + 1 checksum.
    expect(parts(record).byteCount).toBe(9);
  });

  it("writes a checksum the format's own arithmetic agrees with", () => {
    for (const record of lines(toSRecord(ramp(48), { format: "S28", startAddress: 0x1234 }))) {
      const { payload, checksum } = parts(record);
      expect(checksum).toBe(expectedChecksum(payload));
    }
  });

  it("emits uppercase hex", () => {
    expect(toSRecord(new Uint8Array([0xab, 0xcd]))).toMatch(/^[S0-9A-F\n]+$/);
  });
});

describe("optional records", () => {
  it("omits the header unless one is given", () => {
    expect(lines(toSRecord(ramp(2)))[0].slice(0, 2)).not.toBe("S0");
  });

  it("writes the header text as an S0 record at address zero", () => {
    const [header] = lines(toSRecord(ramp(2), { header: "HDR" }));
    expect(header.slice(0, 8)).toBe("S0060000");
    expect(header.slice(8, 14)).toBe("484452"); // "HDR"
    expect(parts(header).checksum).toBe(expectedChecksum(parts(header).payload));
  });

  it("omits the record count unless asked", () => {
    expect(toSRecord(ramp(64))).not.toContain("\nS5");
  });

  it("counts only the data records in S5", () => {
    // 64 bytes at 16 per line is four data records; the header and terminator
    // are not data and must not be counted.
    const text = toSRecord(ramp(64), { header: "HDR", includeRecordCount: true });
    const s5 = lines(text).find((line) => line.startsWith("S5"))!;
    expect(s5.slice(4, 8)).toBe("0004");
  });
});

describe("bytes per line", () => {
  it("defaults to sixteen", () => {
    expect(lines(toSRecord(ramp(32))).filter((l) => l.startsWith("S1"))).toHaveLength(2);
  });

  it("splits the tail into a shorter final record", () => {
    const data = lines(toSRecord(ramp(20))).filter((l) => l.startsWith("S1"));
    expect(parts(data[0]).byteCount).toBe(2 + 16 + 1);
    expect(parts(data[1]).byteCount).toBe(2 + 4 + 1);
  });

  it("clamps a request below one up to one", () => {
    expect(lines(toSRecord(ramp(3), { bytesPerLine: 0 })).filter((l) => l.startsWith("S1"))).toHaveLength(3);
  });

  it("clamps a request above 250 down to 250", () => {
    // The cap exists because the byte count is a single byte and must also
    // carry the address and the checksum.
    const data = lines(toSRecord(ramp(500), { bytesPerLine: 9999 })).filter((l) => l.startsWith("S1"));
    expect(data).toHaveLength(2);
    expect(parts(data[0]).byteCount).toBe(2 + 250 + 1);
  });

  it("writes nothing but a terminator for empty data", () => {
    expect(lines(toSRecord(new Uint8Array(0)))).toEqual(["S9030000FC"]);
  });
});

describe("file naming", () => {
  it.each([
    ["S19", ".s19"],
    ["S28", ".s28"],
    ["S37", ".s37"],
  ] as const)("%s is written as %s", (format, extension) => {
    expect(getSRecordExtension(format)).toBe(extension);
  });

  it("defaults to the 16-bit variant", () => {
    expect(getSRecordExtension()).toBe(".s19");
  });

  it("is served as opaque bytes", () => {
    expect(getSRecordMimeType()).toBe("application/octet-stream");
  });
});

describe("round trip through the reader", () => {
  it("returns the bytes it was given", () => {
    const data = ramp(70);
    expect(Array.from(parseSRecord(toSRecord(data, { format: "S37" })).data)).toEqual(Array.from(data));
  });

  it("preserves a 24-bit start address", () => {
    const text = toSRecord(ramp(4), { format: "S28", startAddress: 0xabcdef });
    expect(parseSRecord(text).startAddress).toBe(0xabcdef);
  });

  it("preserves a 32-bit address below the sign boundary", () => {
    const text = toSRecord(ramp(4), { format: "S37", startAddress: 0x7fffffff - 3 });
    expect(parseSRecord(text).startAddress).toBe(0x7fffffff - 3);
  });
});

/**
 * Addresses in the top half of the 32-bit range.
 *
 * The reader accumulated the address with `address = (address << 8) | byte`.
 * `<<` coerces to int32, so any S3 or S7 address at or above 0x80000000 came
 * back negative - and nothing rejected the file, because the checksum was
 * recomputed from the same number with a mask that hid the sign. `ADDRESS_SIZES`
 * gives four address bytes only to S3 and S7, so those two were the whole of it.
 *
 * The fixtures are generated by the writer above, whose `& 0xff` masking is
 * correct at these addresses, so a failure here is the reader's.
 */
describe("the reader and addresses from 0x80000000 up", () => {
  const at = (startAddress: number) => toSRecord(ramp(4), { format: "S37", startAddress });

  it("reads the largest address below the boundary", () => {
    expect(parseSRecord(at(0x7fffffff - 3)).startAddress).toBe(0x7fffffff - 3);
  });

  it.each([[0x80000000], [0xffffff00], [0xfffffffc]])("reads %d as itself, not as a negative number", (address) => {
    const parsed = parseSRecord(at(address));

    expect(parsed.startAddress).toBe(address);
    expect(parsed.endAddress).toBe(address + 3);
    expect(Array.from(parsed.data)).toEqual(Array.from(ramp(4)));
  });

  it("reads the entry point of an S7 terminator up there", () => {
    expect(parseSRecord(at(0x80000000)).entryPoint).toBe(0x80000000);
    expect(parseSRecord(at(0xffffff00)).entryPoint).toBe(0xffffff00);
  });

  it("reads a file whose records lie on both sides of the boundary", () => {
    // One record at 0x7FFFFFFE and one at 0x80000000. With the second read as
    // negative, the two were four gigabytes apart and the file was refused as too large.
    const parsed = parseSRecord(toSRecord(ramp(4), { format: "S37", startAddress: 0x7ffffffe, bytesPerLine: 2 }));

    expect(parsed.startAddress).toBe(0x7ffffffe);
    expect(parsed.endAddress).toBe(0x80000001);
    expect(Array.from(parsed.data)).toEqual(Array.from(ramp(4)));
  });

  it("still refuses a record up there whose checksum is wrong", () => {
    const lines = at(0x80000000).split("\n");
    const data = lines.findIndex((line) => line.startsWith("S3"));
    // The same record with its address moved by one, and its checksum left alone.
    lines[data] = lines[data]!.replace("S30980000000", "S30980000001");

    expect(() => parseSRecord(lines.join("\n"))).toThrow(/Checksum mismatch/);
  });
});

/**
 * Data that reaches past what a format's addresses can say.
 *
 * S19 addresses are two bytes. The writer masked an address to them, so the
 * second half of a 128 KiB image was written at 0000 again: a well-formed
 * file, checksums and all, that makes a programmer write the second half over
 * the first. The writer now picks the smallest format that reaches the data
 * when it is not told one, and refuses a format it is told that does not.
 */
describe("data past the format's addresses", () => {
  const IMAGE = 0x20000;
  const dataLines = (text: string, type: string) => lines(text).filter((l) => l.startsWith(type));

  it("says which format the data needs, and nothing of a format that holds it", () => {
    expect(sRecordRangeProblem(IMAGE, 0, "S19")).toBe("S19 addresses stop at 0xFFFF; this data needs S28 or S37.");
    expect(sRecordRangeProblem(IMAGE, 0, "S28")).toBeNull();
    expect(sRecordRangeProblem(IMAGE, 0, "S37")).toBeNull();
    expect(sRecordRangeProblem(0x10, 0xfffff8, "S28")).toBe("S28 addresses stop at 0xFFFFFF; this data needs S37.");
    expect(sRecordRangeProblem(0x10, 0x1000000, "S19")).toBe("S19 addresses stop at 0xFFFF; this data needs S37.");
    expect(sRecordRangeProblem(0x10, 0xfffffff8, "S37")).toBe("S37 addresses stop at 0xFFFFFFFF; this data does not fit at that start address.");
  });

  it("counts the last byte, not the one after it", () => {
    // 64 KiB from 0000 ends at FFFF, which S19 can say.
    expect(sRecordRangeProblem(0x10000, 0, "S19")).toBeNull();
    expect(sRecordRangeProblem(0x10001, 0, "S19")).not.toBeNull();
    expect(sRecordFormatFor(0x10000, 0)).toBe("S19");
    expect(sRecordFormatFor(0x10001, 0)).toBe("S28");
    expect(sRecordFormatFor(0x10, 0xfffff8)).toBe("S37");
  });

  it("writes 128 KiB as S28 when no format is given, every record at its own address", () => {
    const data = ramp(IMAGE);
    const text = toSRecord(data);

    expect(dataLines(text, "S1")).toEqual([]);
    const records = dataLines(text, "S2");
    const addresses = records.map((line) => line.slice(4, 10));
    expect(new Set(addresses).size).toBe(addresses.length);
    expect(addresses[0]).toBe("000000");
    // The record that S19 wrote at 0000 a second time.
    expect(addresses).toContain("010000");
    expect(addresses[addresses.length - 1]).toBe("01FFF0");
    expect(lines(text)[lines(text).length - 1]!.startsWith("S8")).toBe(true);
    expect(Array.from(parseSRecord(text).data)).toEqual(Array.from(data));
  });

  it("moves a small file up a format when its start address puts its end past FFFF", () => {
    const text = toSRecord(ramp(32), { startAddress: 0xfff0 });

    expect(dataLines(text, "S2").map((line) => line.slice(4, 10))).toEqual(["00FFF0", "010000"]);
  });

  it("refuses a format it is told that cannot hold the data", () => {
    expect(() => toSRecord(ramp(IMAGE), { format: "S19" })).toThrow(SRecordRangeError);
    expect(() => toSRecord(ramp(IMAGE), { format: "S19" })).toThrow("S19 addresses stop at 0xFFFF; this data needs S28 or S37.");
    expect(() => toSRecord(ramp(32), { format: "S19", startAddress: 0xfff0 })).toThrow(SRecordRangeError);
    expect(() => toSRecord(ramp(IMAGE), { format: "S28" })).not.toThrow();
  });

  it("counts more than 65,535 records in an S6 record, which has the room", () => {
    const few = lines(toSRecord(ramp(4), { bytesPerLine: 1, includeRecordCount: true }));
    expect(few[few.length - 2]).toBe(`S5030004${expectedChecksum("030004")}`);

    const many = lines(toSRecord(ramp(0x10001), { bytesPerLine: 1, includeRecordCount: true }));
    expect(many[many.length - 2]).toBe(`S604010001${expectedChecksum("04010001")}`);
  });

  it("keeps every address inside the space when the data fits", () => {
    // The counterpart that makes the above a real limit rather than an
    // artefact of the assertion: under 64 KiB nothing collides.
    const data = lines(toSRecord(ramp(0x400), { format: "S19" })).filter((l) => l.startsWith("S1"));
    const addresses = data.map((line) => line.slice(4, 8));
    expect(new Set(addresses).size).toBe(addresses.length);
  });
});

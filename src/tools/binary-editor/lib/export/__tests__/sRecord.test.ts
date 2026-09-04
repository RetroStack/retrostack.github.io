/**
 * The Motorola S-record writer, and the reader defect it exposes.
 *
 * Every emitted line is verified with a checksum routine written here rather
 * than with the module's own `calculateChecksum`. A test that reuses the
 * implementation's arithmetic proves the two agree with each other, not that
 * either agrees with the format.
 */
import { getSRecordExtension, getSRecordMimeType, toSRecord } from "../sRecord";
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
 * The int32 overflow in the reader.
 *
 * `lib/import/sRecord.ts:122` accumulates the address with
 * `address = (address << 8) | byte`. `<<` coerces to int32, so any S3 or S7
 * address at or above 0x80000000 comes back negative. `ADDRESS_SIZES` gives
 * four address bytes only to S3 and S7, so those two record types are the whole
 * of the exposure.
 *
 * The fixtures are generated by the writer above, whose `& 0xff` masking is
 * correct at these addresses, so a failure here is the reader's.
 */
describe("the reader's 32-bit address overflow", () => {
  const at = (startAddress: number) => toSRecord(ramp(4), { format: "S37", startAddress });

  it("reads the largest positive address correctly", () => {
    // The boundary case, and the reason the tests below are not vacuous: a
    // reader that was simply broken for all 32-bit addresses would fail here.
    expect(parseSRecord(at(0x7fffffff)).startAddress).toBe(0x7fffffff);
  });

  it.each([
    [0x80000000, -2147483648],
    [0xfffffffc, -4],
  ])("reads 0x%s as %d", (written, parsed) => {
    expect(parseSRecord(at(written)).startAddress).toBe(parsed);
  });

  it("still validates the checksum, so the file looks healthy", () => {
    // This is why it is silent. The reader recomputes the checksum from the
    // already-corrupted address with `(address >> shift) & 0xff`, and the mask
    // discards the sign extension - recovering exactly the bytes the writer
    // emitted. Nothing rejects the file.
    expect(() => parseSRecord(at(0x80000000))).not.toThrow();
  });

  it("carries the corruption into the entry point of an S7 terminator", () => {
    expect(parseSRecord(at(0x80000000)).entryPoint).toBe(-2147483648);
  });

  it("keeps the payload intact, so only the addresses are wrong", () => {
    // Offsets are computed relative to `minAddress`, so the bytes survive a
    // sign flip that both ends share. A user sees correct data at a nonsense
    // address rather than corrupted data.
    const data = ramp(4);
    expect(Array.from(parseSRecord(at(0x80000000)).data)).toEqual(Array.from(data));
  });
});

/**
 * The writer's own 16-bit ceiling.
 *
 * S19 addresses are two bytes, and `getAddressBytes` masks to them with
 * `& 0xff` rather than refusing or promoting the format. Anything past 64 KiB
 * therefore wraps to the start of the address space with no warning, and the
 * checksum is computed over the wrapped address, so the file is well-formed.
 */
describe("S19 above 64 KiB", () => {
  const OVERSIZED = 0x11000;

  it("wraps past the 16-bit address space instead of refusing", () => {
    const data = lines(toSRecord(ramp(OVERSIZED), { format: "S19" })).filter((l) => l.startsWith("S1"));
    const addresses = data.map((line) => line.slice(4, 8));

    // 0x10000 is written as 0000 - the same address the file opened with.
    expect(addresses[0]).toBe("0000");
    expect(addresses).toContain("0000");
    expect(new Set(addresses).size).toBeLessThan(addresses.length);
  });

  it("produces a file that reads back as valid, with colliding records", () => {
    const text = toSRecord(ramp(OVERSIZED), { format: "S19" });

    // Well-formed enough to parse: nothing in either direction notices that
    // two records claim the same address.
    expect(() => parseSRecord(text)).not.toThrow();
    expect(parseSRecord(text).data.length).toBeLessThan(OVERSIZED);
  });

  it("keeps every address inside the space when the data fits", () => {
    // The counterpart that makes the above a real limit rather than an
    // artefact of the assertion: under 64 KiB nothing collides.
    const data = lines(toSRecord(ramp(0x400), { format: "S19" })).filter((l) => l.startsWith("S1"));
    const addresses = data.map((line) => line.slice(4, 8));
    expect(new Set(addresses).size).toBe(addresses.length);
  });
});

/**
 * Tests for byte/base64 conversion.
 *
 * The landing page's ROM handoff used to encode with
 * `btoa(String.fromCharCode.apply(null, Array.from(bytes)))`, which spreads
 * every byte as a separate function argument. That exceeds the engine's
 * argument limit and throws RangeError, so opening any reasonably sized EPROM
 * image failed outright. These tests pin the chunked implementation against
 * sizes where the naive approach breaks.
 */

import { bytesToBase64, base64ToBytes, parseHexBytes } from "@/tools/binary-editor/lib/utils/conversion";

function makeRom(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    bytes[i] = i % 256;
  }
  return bytes;
}

describe("bytesToBase64", () => {
  it("round-trips an empty array", () => {
    expect(Array.from(base64ToBytes(bytesToBase64(new Uint8Array(0))) ?? [])).toEqual([]);
  });

  it("round-trips every byte value", () => {
    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i++) bytes[i] = i;

    expect(Array.from(base64ToBytes(bytesToBase64(bytes)) ?? [])).toEqual(Array.from(bytes));
  });

  // 2 KiB, 32 KiB and 64 KiB all encode fine either way; 128 KiB and above are
  // where the argument-spreading approach threw.
  it.each([2 * 1024, 32 * 1024, 64 * 1024, 128 * 1024, 512 * 1024, 1024 * 1024])(
    "encodes a %i byte ROM without exceeding the call stack",
    (size) => {
      const rom = makeRom(size);

      const encoded = bytesToBase64(rom);
      const decoded = base64ToBytes(encoded);

      expect(decoded).not.toBeNull();
      expect(decoded!.length).toBe(size);
      // Spot-check the boundaries and the middle rather than 1 MiB of equality.
      expect(decoded![0]).toBe(rom[0]);
      expect(decoded![Math.floor(size / 2)]).toBe(rom[Math.floor(size / 2)]);
      expect(decoded![size - 1]).toBe(rom[size - 1]);
    },
  );

  it("demonstrates the failure mode the chunked encoder avoids", () => {
    const rom = makeRom(512 * 1024);

    // The previous implementation, verbatim.
    expect(() => btoa(String.fromCharCode.apply(null, Array.from(rom) as number[]))).toThrow(RangeError);
    // The current one handles the same input.
    expect(() => bytesToBase64(rom)).not.toThrow();
  });
});


describe("parseHexBytes", () => {
  it("reads groups of hex digits, however they are separated and whether or not they say 0x", () => {
    const expected = new Uint8Array([0x00, 0xff, 0xa5, 0xb3]);
    for (const text of ["00 FF A5 B3", "00ffa5b3", "00-FF-A5-B3", "0x00, 0xFF, 0xA5, 0xB3", "00:ff;a5\tB3", "  0X00FF  a5b3 "]) {
      expect(parseHexBytes(text)).toEqual(expected);
    }
  });

  it("is not hex with anything else in it: nothing is skipped over", () => {
    for (const text of ["zz00ff", "00 GG", "FF.", "$FF", "FFh", "0x", "0x0x12", "", "   ", ",;"]) {
      expect(parseHexBytes(text)).toBeNull();
    }
  });

  it("takes one digit for one byte, and an odd run of more for a slip", () => {
    expect(parseHexBytes("A")).toEqual(new Uint8Array([0x0a]));
    expect(parseHexBytes("0xA, 0xB")).toEqual(new Uint8Array([0x0a, 0x0b]));
    expect(parseHexBytes("123")).toBeNull();
    expect(parseHexBytes("0x123")).toBeNull();
  });

  it("asks a single digit to say it is hex when strict, since the text may be words", () => {
    expect(parseHexBytes("0xA, 0xB", { strict: true })).toEqual(new Uint8Array([0x0a, 0x0b]));
    expect(parseHexBytes("A B", { strict: true })).toBeNull();
    // Whole bytes are hex either way.
    expect(parseHexBytes("DE AD", { strict: true })).toEqual(new Uint8Array([0xde, 0xad]));
  });
});

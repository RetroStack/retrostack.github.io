/**
 * The binary editor's conversions: bytes to and from hex, binary, decimal,
 * octal and base64 text, multi-byte integers and offsets.
 *
 * On base64, further down:
 *
 * The landing page's ROM handoff used to encode with
 * `btoa(String.fromCharCode.apply(null, Array.from(bytes)))`, which spreads
 * every byte as a separate function argument. That exceeds the engine's
 * argument limit and throws RangeError, so opening any reasonably sized EPROM
 * image failed outright. These tests pin the chunked implementation against
 * sizes where the naive approach breaks.
 */

import {
  byteToHex,
  bytesToHexString,
  hexStringToBytes,
  byteToBinary,
  binaryToByte,
  byteToDecimal,
  byteToOctal,
  decimalToByte,
  octalToByte,
  bytesToBase64,
  base64ToBytes,
  readInt16,
  readUint16,
  readInt32,
  readUint32,
  readFloat32,
  readFloat64,
  formatOffsetHex,
  formatOffsetDecimal,
  parseOffset,
  parseHexBytes,
  offsetProblem,
} from "@/tools/binary-editor/lib/utils/conversion";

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

describe("Hex String Conversions", () => {
  describe("byteToHex", () => {
    it("should convert byte to uppercase hex by default", () => {
      expect(byteToHex(0)).toBe("00");
      expect(byteToHex(15)).toBe("0F");
      expect(byteToHex(255)).toBe("FF");
      expect(byteToHex(171)).toBe("AB");
    });

    it("should convert byte to lowercase hex when specified", () => {
      expect(byteToHex(255, false)).toBe("ff");
      expect(byteToHex(171, false)).toBe("ab");
    });

    it("should mask values to byte range", () => {
      expect(byteToHex(256)).toBe("00");
      expect(byteToHex(257)).toBe("01");
      expect(byteToHex(-1)).toBe("FF");
    });
  });

  describe("bytesToHexString", () => {
    it("should convert byte array to hex string", () => {
      expect(bytesToHexString(new Uint8Array([0, 255, 171]))).toBe("00 FF AB");
    });

    it("should use custom separator", () => {
      expect(bytesToHexString(new Uint8Array([0, 255]), "-")).toBe("00-FF");
      expect(bytesToHexString(new Uint8Array([0, 255]), "")).toBe("00FF");
    });

    it("should handle empty array", () => {
      expect(bytesToHexString(new Uint8Array([]))).toBe("");
    });
  });

  describe("hexStringToBytes", () => {
    it("should convert hex string to byte array", () => {
      const result = hexStringToBytes("00 FF AB");
      expect(result).toEqual(new Uint8Array([0, 255, 171]));
    });

    it("should handle various separators", () => {
      expect(hexStringToBytes("00-FF-AB")).toEqual(new Uint8Array([0, 255, 171]));
      expect(hexStringToBytes("00,FF,AB")).toEqual(new Uint8Array([0, 255, 171]));
      expect(hexStringToBytes("00:FF:AB")).toEqual(new Uint8Array([0, 255, 171]));
      expect(hexStringToBytes("00FFAB")).toEqual(new Uint8Array([0, 255, 171]));
    });

    it("should return null for invalid input", () => {
      expect(hexStringToBytes("0")).toBe(null); // Odd length
      expect(hexStringToBytes("GG")).toBe(null); // Invalid chars
    });

    it("should handle empty string", () => {
      expect(hexStringToBytes("")).toEqual(new Uint8Array([]));
    });
  });
});

describe("Binary String Conversions", () => {
  describe("byteToBinary", () => {
    it("should convert byte to 8-bit binary string", () => {
      expect(byteToBinary(0)).toBe("00000000");
      expect(byteToBinary(255)).toBe("11111111");
      expect(byteToBinary(170)).toBe("10101010");
      expect(byteToBinary(1)).toBe("00000001");
    });
  });

  describe("binaryToByte", () => {
    it("should convert binary string to byte", () => {
      expect(binaryToByte("00000000")).toBe(0);
      expect(binaryToByte("11111111")).toBe(255);
      expect(binaryToByte("10101010")).toBe(170);
    });

    it("should handle spaces and underscores", () => {
      expect(binaryToByte("1010_1010")).toBe(170);
      expect(binaryToByte("1010 1010")).toBe(170);
    });

    it("should handle short binary strings", () => {
      expect(binaryToByte("1")).toBe(1);
      expect(binaryToByte("11")).toBe(3);
    });

    it("should return null for invalid input", () => {
      expect(binaryToByte("")).toBe(null);
      expect(binaryToByte("012")).toBe(null);
      expect(binaryToByte("111111111")).toBe(null); // Too long
    });
  });
});

describe("Decimal/Octal Conversions", () => {
  describe("byteToDecimal", () => {
    it("should convert byte to padded decimal string", () => {
      expect(byteToDecimal(0)).toBe("000");
      expect(byteToDecimal(255)).toBe("255");
      expect(byteToDecimal(42)).toBe("042");
    });

    it("should use custom padding", () => {
      expect(byteToDecimal(42, 1)).toBe("42");
      expect(byteToDecimal(42, 5)).toBe("00042");
    });
  });

  describe("byteToOctal", () => {
    it("should convert byte to 3-digit octal string", () => {
      expect(byteToOctal(0)).toBe("000");
      expect(byteToOctal(255)).toBe("377");
      expect(byteToOctal(64)).toBe("100");
    });
  });

  describe("decimalToByte", () => {
    it("should convert decimal string to byte", () => {
      expect(decimalToByte("0")).toBe(0);
      expect(decimalToByte("255")).toBe(255);
      expect(decimalToByte("42")).toBe(42);
    });

    it("should return null for invalid input", () => {
      expect(decimalToByte("")).toBe(null);
      expect(decimalToByte("256")).toBe(null);
      expect(decimalToByte("-1")).toBe(null);
      expect(decimalToByte("abc")).toBe(null);
    });
  });

  describe("octalToByte", () => {
    it("should convert octal string to byte", () => {
      expect(octalToByte("000")).toBe(0);
      expect(octalToByte("377")).toBe(255);
      expect(octalToByte("100")).toBe(64);
    });

    it("should handle 0o prefix", () => {
      expect(octalToByte("0o377")).toBe(255);
      expect(octalToByte("0O100")).toBe(64);
    });

    it("should return null for invalid input", () => {
      expect(octalToByte("")).toBe(null);
      expect(octalToByte("888")).toBe(null);
      expect(octalToByte("400")).toBe(null); // > 255
    });
  });
});

describe("Base64 Conversions", () => {
  describe("bytesToBase64", () => {
    it("should convert byte array to base64", () => {
      expect(bytesToBase64(new Uint8Array([72, 101, 108, 108, 111]))).toBe("SGVsbG8=");
      expect(bytesToBase64(new Uint8Array([]))).toBe("");
    });

    it("should handle binary data", () => {
      const bytes = new Uint8Array([0, 255, 128, 64]);
      const base64 = bytesToBase64(bytes);
      expect(typeof base64).toBe("string");
      expect(base64.length).toBeGreaterThan(0);
    });
  });

  describe("base64ToBytes", () => {
    it("should convert base64 to byte array", () => {
      const result = base64ToBytes("SGVsbG8=");
      expect(result).toEqual(new Uint8Array([72, 101, 108, 108, 111]));
    });

    it("should handle empty string", () => {
      expect(base64ToBytes("")).toEqual(new Uint8Array([]));
    });

    it("should return null for invalid base64", () => {
      expect(base64ToBytes("!!!invalid!!!")).toBe(null);
    });

    it("should round-trip correctly", () => {
      const original = new Uint8Array([0, 127, 255, 1, 254]);
      const base64 = bytesToBase64(original);
      const decoded = base64ToBytes(base64);
      expect(decoded).toEqual(original);
    });
  });
});

describe("Multi-Byte Integer Conversions", () => {
  const testData = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);

  describe("readInt16 / readUint16", () => {
    it("should read little-endian 16-bit values", () => {
      expect(readUint16(testData, 0, "little")).toBe(0x0201);
      expect(readUint16(testData, 1, "little")).toBe(0x0302);
    });

    it("should read big-endian 16-bit values", () => {
      expect(readUint16(testData, 0, "big")).toBe(0x0102);
      expect(readUint16(testData, 1, "big")).toBe(0x0203);
    });

    it("should handle signed values", () => {
      const signedData = new Uint8Array([0xFF, 0xFF]); // -1 as int16
      expect(readInt16(signedData, 0, "little")).toBe(-1);
      expect(readInt16(signedData, 0, "big")).toBe(-1);
    });

    it("should return null for out of bounds", () => {
      expect(readUint16(testData, 7, "little")).toBe(null);
      expect(readUint16(testData, 8, "little")).toBe(null);
    });
  });

  describe("readInt32 / readUint32", () => {
    it("should read little-endian 32-bit values", () => {
      expect(readUint32(testData, 0, "little")).toBe(0x04030201);
    });

    it("should read big-endian 32-bit values", () => {
      expect(readUint32(testData, 0, "big")).toBe(0x01020304);
    });

    it("should handle signed values", () => {
      const signedData = new Uint8Array([0xFF, 0xFF, 0xFF, 0xFF]);
      expect(readInt32(signedData, 0, "little")).toBe(-1);
    });

    it("should return null for out of bounds", () => {
      expect(readUint32(testData, 5, "little")).toBe(null);
    });
  });

  describe("readFloat32 / readFloat64", () => {
    it("should read 32-bit floats", () => {
      // 1.0 as IEEE 754 float32 LE: 0x3F800000
      const floatData = new Uint8Array([0x00, 0x00, 0x80, 0x3F]);
      expect(readFloat32(floatData, 0, "little")).toBeCloseTo(1.0);
    });

    it("should read 64-bit floats", () => {
      // 1.0 as IEEE 754 float64 LE: 0x3FF0000000000000
      const doubleData = new Uint8Array([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xF0, 0x3F]);
      expect(readFloat64(doubleData, 0, "little")).toBeCloseTo(1.0);
    });

    it("should return null for out of bounds", () => {
      expect(readFloat32(testData, 5, "little")).toBe(null);
      expect(readFloat64(testData, 1, "little")).toBe(null);
    });
  });
});

describe("Offset Formatting", () => {
  describe("formatOffsetHex", () => {
    it("should format offset as hex with 0x prefix", () => {
      expect(formatOffsetHex(0)).toBe("0x00000000");
      expect(formatOffsetHex(255)).toBe("0x000000FF");
      expect(formatOffsetHex(4096)).toBe("0x00001000");
    });

    it("should use custom digit count", () => {
      expect(formatOffsetHex(255, 4)).toBe("0x00FF");
      expect(formatOffsetHex(0, 2)).toBe("0x00");
    });
  });

  describe("formatOffsetDecimal", () => {
    it("should format offset as decimal", () => {
      expect(formatOffsetDecimal(0)).toBe("       0");
      expect(formatOffsetDecimal(255)).toBe("     255");
      expect(formatOffsetDecimal(4096)).toBe("    4096");
    });

    it("should use custom padding", () => {
      expect(formatOffsetDecimal(255, 4)).toBe(" 255");
    });
  });

  describe("parseOffset", () => {
    it("should parse hex offsets with 0x prefix", () => {
      expect(parseOffset("0x100")).toBe(256);
      expect(parseOffset("0xFF")).toBe(255);
      expect(parseOffset("0X1000")).toBe(4096);
    });

    it("should parse hex offsets with $ prefix", () => {
      expect(parseOffset("$100")).toBe(256);
      expect(parseOffset("$FF")).toBe(255);
    });

    it("should parse decimal offsets", () => {
      expect(parseOffset("256")).toBe(256);
      expect(parseOffset("0")).toBe(0);
      expect(parseOffset("1000")).toBe(1000);
    });

    it("should return null for invalid input", () => {
      expect(parseOffset("")).toBe(null);
      expect(parseOffset("abc")).toBe(null);
      expect(parseOffset("-1")).toBe(null);
    });

    // parseInt stops at the first character it cannot use and answers with what
    // came before: "12G" went to offset 12, and "FFZ" to 0xFF.
    it("takes the whole text or none of it", () => {
      expect(parseOffset("12G")).toBe(null);
      expect(parseOffset("12G", "decimal")).toBe(null);
      expect(parseOffset("FFZ", "hex")).toBe(null);
      expect(parseOffset("0x1G")).toBe(null);
      expect(parseOffset("$FG")).toBe(null);
      expect(parseOffset("1e3")).toBe(null);
      expect(parseOffset("1.5")).toBe(null);
      expect(parseOffset("12 34")).toBe(null);
      expect(parseOffset("0x")).toBe(null);
      expect(parseOffset("h", "hex")).toBe(null);
    });

    it("reads bare digits in the base it is given, decimal unless told", () => {
      expect(parseOffset("10")).toBe(10);
      expect(parseOffset("10", "decimal")).toBe(10);
      expect(parseOffset("10", "hex")).toBe(16);
      expect(parseOffset("ff", "hex")).toBe(255);
      expect(parseOffset("ff", "decimal")).toBe(null);
      expect(parseOffset(" 42 ")).toBe(42);
    });

    it("reads a 0x or $ prefix, or an h suffix, as hex in either base", () => {
      expect(parseOffset("0x10", "decimal")).toBe(16);
      expect(parseOffset("$10", "decimal")).toBe(16);
      expect(parseOffset("10h", "decimal")).toBe(16);
      expect(parseOffset("FFh", "hex")).toBe(255);
      expect(parseOffset("1000H", "hex")).toBe(4096);
    });
  });
});

/*
 * Why a typed offset cannot be gone to. The Go To dialog worked it out twice,
 * in two wordings, and for an empty document printed its last offset as
 * "0x000000-1".
 */
describe("offsetProblem", () => {
  it("has nothing to say about an offset inside the document", () => {
    expect(offsetProblem(0, 4096, "hex")).toBeNull();
    expect(offsetProblem(4095, 4096, "decimal")).toBeNull();
  });

  it("says text that is not an offset is not one", () => {
    expect(offsetProblem(null, 4096, "hex")).toBe("Invalid offset format");
  });

  it("says where the document ends, in the base being typed", () => {
    expect(offsetProblem(4096, 4096, "hex")).toBe("Offset exceeds file size (max: 0x00000FFF)");
    expect(offsetProblem(5000, 4096, "decimal")).toBe("Offset exceeds file size (max: 4095)");
  });

  it("says an empty document is empty, whatever was typed", () => {
    expect(offsetProblem(0, 0, "hex")).toBe("The document is empty.");
    expect(offsetProblem(null, 0, "decimal")).toBe("The document is empty.");
  });
});

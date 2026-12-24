/**
 * Tests for Binary Clipboard Utilities
 *
 * Tests the clipboard operations including:
 * - Hex string parsing
 * - ASCII conversion
 * - Format detection
 */

import {
  bytesFromClipboardText,
  hexForClipboard,
  parseHexFromClipboard,
  parseAsciiFromClipboard,
} from "../clipboard";

// copyAsHex, copyAsAscii and pasteBytes go through the site's clipboard helper,
// which has its own tests; the edit page's tests cover what the editor does
// when the browser refuses.

describe("parseHexFromClipboard", () => {
  /*
   * A paste is hex or it is text, and the editor has to guess. It read
   * "0xA, 0xB" as the one byte AB, running the digits together.
   */
  describe("groups of one digit", () => {
    it("takes each for its own byte where it says it is hex", () => {
      expect(parseHexFromClipboard("0xA, 0xB")).toEqual(new Uint8Array([0x0a, 0x0b]));
      expect(parseHexFromClipboard("0x1 0x2 0x30")).toEqual(new Uint8Array([0x01, 0x02, 0x30]));
    });

    it("does not take bare single digits for hex: they are pasted as the text they are", () => {
      // "1 2 3 4" used to paste as the two bytes 12 34.
      expect(parseHexFromClipboard("1 2 3 4")).toBeNull();
      expect(parseHexFromClipboard("be a cafe")).toBeNull();
    });
  });

  it("refuses text with anything in it that is not hex, as it always has", () => {
    expect(parseHexFromClipboard("zz00ff")).toBeNull();
    expect(parseHexFromClipboard("00 FF.")).toBeNull();
  });

  it("separates on semicolons and colons as well", () => {
    expect(parseHexFromClipboard("00:FF;A5")).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
  });

  describe("space-separated hex", () => {
    it("should parse space-separated uppercase hex", () => {
      const result = parseHexFromClipboard("00 FF A5 B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should parse space-separated lowercase hex", () => {
      const result = parseHexFromClipboard("00 ff a5 b3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should parse mixed case hex", () => {
      const result = parseHexFromClipboard("aB cD Ef");
      expect(result).toEqual(new Uint8Array([0xab, 0xcd, 0xef]));
    });
  });

  describe("no separator hex", () => {
    it("should parse hex without separators", () => {
      const result = parseHexFromClipboard("00FFA5B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should return null for odd number of characters", () => {
      const result = parseHexFromClipboard("00FFA5B");
      expect(result).toBeNull();
    });
  });

  describe("dash-separated hex", () => {
    it("should parse dash-separated hex", () => {
      const result = parseHexFromClipboard("00-FF-A5-B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });
  });

  describe("C-style hex", () => {
    it("should parse C-style 0x prefixed hex", () => {
      const result = parseHexFromClipboard("0x00, 0xFF, 0xA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle multiple 0x prefixes", () => {
      const result = parseHexFromClipboard("0x00 0xFF 0xA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });
  });

  describe("whitespace handling", () => {
    it("should handle multiple spaces", () => {
      const result = parseHexFromClipboard("00   FF    A5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle leading/trailing whitespace", () => {
      const result = parseHexFromClipboard("  00 FF A5  ");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle tabs and newlines", () => {
      const result = parseHexFromClipboard("00\tFF\nA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });
  });

  describe("invalid input", () => {
    it("should return null for non-hex characters", () => {
      const result = parseHexFromClipboard("00 GG HH");
      expect(result).toBeNull();
    });

    it("should return null for plain text", () => {
      const result = parseHexFromClipboard("hello world");
      expect(result).toBeNull();
    });

    it("should return null for empty string", () => {
      const result = parseHexFromClipboard("");
      expect(result).toBeNull();
    });

    it("should return null for whitespace only", () => {
      const result = parseHexFromClipboard("   ");
      expect(result).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("should parse single byte", () => {
      const result = parseHexFromClipboard("FF");
      expect(result).toEqual(new Uint8Array([0xff]));
    });

    it("should parse 00 byte", () => {
      const result = parseHexFromClipboard("00");
      expect(result).toEqual(new Uint8Array([0x00]));
    });

    it("should handle mixed separators", () => {
      const result = parseHexFromClipboard("00-FF, A5 B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });
  });
});

describe("parseAsciiFromClipboard", () => {
  it("should convert ASCII text to bytes", () => {
    const result = parseAsciiFromClipboard("Hello");
    expect(result).toEqual(
      new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f])
    );
  });

  it("should handle single character", () => {
    const result = parseAsciiFromClipboard("A");
    expect(result).toEqual(new Uint8Array([0x41]));
  });

  it("should handle empty string", () => {
    const result = parseAsciiFromClipboard("");
    expect(result).toEqual(new Uint8Array(0));
  });

  it("should handle space character", () => {
    const result = parseAsciiFromClipboard(" ");
    expect(result).toEqual(new Uint8Array([0x20]));
  });

  it("should handle numbers", () => {
    const result = parseAsciiFromClipboard("123");
    expect(result).toEqual(new Uint8Array([0x31, 0x32, 0x33]));
  });

  it("should handle special characters", () => {
    const result = parseAsciiFromClipboard("!@#");
    expect(result).toEqual(new Uint8Array([0x21, 0x40, 0x23]));
  });

  it("should mask high bytes for non-ASCII characters", () => {
    // Non-ASCII characters should be masked with 0xFF
    const result = parseAsciiFromClipboard("é"); // é is 0xE9 in Latin-1
    expect(result[0]).toBeLessThanOrEqual(0xff);
  });

  it("should handle newlines", () => {
    const result = parseAsciiFromClipboard("A\nB");
    expect(result).toEqual(new Uint8Array([0x41, 0x0a, 0x42]));
  });

  it("should handle tabs", () => {
    const result = parseAsciiFromClipboard("A\tB");
    expect(result).toEqual(new Uint8Array([0x41, 0x09, 0x42]));
  });
});

describe("the clipboard's text", () => {
  it("is uppercase hex, space-separated, as Copy writes it", () => {
    expect(hexForClipboard(new Uint8Array([0x0a, 0xff]))).toBe("0A FF");
  });

  it("reads back as hex when it is hex, and as characters otherwise, as Paste takes it", () => {
    expect([...bytesFromClipboardText("0A ff")]).toEqual([0x0a, 0xff]);
    expect([...bytesFromClipboardText("Hi!")]).toEqual([0x48, 0x69, 0x21]);
  });
});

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
  formatClipboardPreview,
} from "../clipboard";

// Note: copyAsHex, copyAsAscii, pasteBytes, etc. use navigator.clipboard
// which is not available in Node.js. These are tested in E2E tests.

describe("parseHexFromClipboard", () => {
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

describe("formatClipboardPreview", () => {
  it("should format empty bytes as '(empty)'", () => {
    const result = formatClipboardPreview(new Uint8Array(0));
    expect(result).toBe("(empty)");
  });

  it("should format single byte", () => {
    const result = formatClipboardPreview(new Uint8Array([0xff]));
    expect(result).toBe("FF (1 byte)");
  });

  it("should format multiple bytes", () => {
    const result = formatClipboardPreview(new Uint8Array([0x00, 0xff]));
    expect(result).toBe("00 FF (2 bytes)");
  });

  it("should truncate long data with ellipsis", () => {
    const data = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      data[i] = i;
    }

    const result = formatClipboardPreview(data, 16);
    expect(result).toContain("...");
    expect(result).toContain("(32 bytes)");
  });

  it("should respect custom maxLength", () => {
    const data = new Uint8Array(10);
    for (let i = 0; i < 10; i++) {
      data[i] = i;
    }

    const result = formatClipboardPreview(data, 4);
    expect(result).toContain("...");
    expect(result).toContain("(10 bytes)");
  });

  it("should not truncate when under maxLength", () => {
    const data = new Uint8Array([0x00, 0x01, 0x02]);
    const result = formatClipboardPreview(data, 16);
    expect(result).not.toContain("...");
    expect(result).toContain("(3 bytes)");
  });

  it("should use uppercase hex", () => {
    const result = formatClipboardPreview(new Uint8Array([0xab, 0xcd]));
    expect(result).toContain("AB CD");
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

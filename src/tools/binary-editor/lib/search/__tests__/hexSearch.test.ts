/**
 * Tests for Hex Pattern Search
 *
 * Tests the hex search functionality including:
 * - Pattern parsing
 * - Forward and backward search
 * - Wrapping behavior
 * - Edge cases
 */

import {
  parseHexPattern,
  searchHex,
} from "../hexSearch";

describe("parseHexPattern", () => {
  describe("space-separated hex", () => {
    it("should parse space-separated uppercase hex", () => {
      const result = parseHexPattern("00 FF A5 B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should parse space-separated lowercase hex", () => {
      const result = parseHexPattern("00 ff a5 b3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should parse mixed case hex", () => {
      const result = parseHexPattern("aB cD Ef");
      expect(result).toEqual(new Uint8Array([0xab, 0xcd, 0xef]));
    });
  });

  describe("no separator hex", () => {
    it("should parse hex without separators", () => {
      const result = parseHexPattern("00FFA5B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });

    it("should return null for odd number of characters", () => {
      const result = parseHexPattern("00FFA5B");
      expect(result).toBeNull();
    });
  });

  describe("dash-separated hex", () => {
    it("should parse dash-separated hex", () => {
      const result = parseHexPattern("00-FF-A5-B3");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
    });
  });

  describe("C-style hex", () => {
    it("should parse C-style 0x prefixed hex", () => {
      const result = parseHexPattern("0x00, 0xFF, 0xA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle multiple 0x prefixes", () => {
      const result = parseHexPattern("0x00 0xFF 0xA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });
  });

  describe("whitespace handling", () => {
    it("should handle multiple spaces", () => {
      const result = parseHexPattern("00   FF    A5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle leading/trailing whitespace", () => {
      const result = parseHexPattern("  00 FF A5  ");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });

    it("should handle tabs", () => {
      const result = parseHexPattern("00\tFF\tA5");
      expect(result).toEqual(new Uint8Array([0x00, 0xff, 0xa5]));
    });
  });

  describe("invalid input", () => {
    /*
     * Whatever was not a hex digit used to be thrown away and the rest
     * searched for: "00 GG HH" found every 00, "zz00ff" every 00 FF, and a
     * typing slip found something other than what was meant, without a word.
     * A pattern with anything in it that is not hex is not a pattern.
     */
    it.each(["00 GG HH", "zz00ff", "FF GG", "invalid", "00 FF!", "0x", "12 0xZZ"])("does not search for the hex-looking part of %j", (pattern) => {
      expect(parseHexPattern(pattern)).toBeNull();
    });

    it("takes each group for its own byte: 0xA, 0xB is two bytes, not AB", () => {
      // The 0x was struck out wherever it stood and the digits run together.
      expect(parseHexPattern("0xA, 0xB")).toEqual(new Uint8Array([0x0a, 0x0b]));
      expect(parseHexPattern("A B")).toEqual(new Uint8Array([0x0a, 0x0b]));
      expect(parseHexPattern("0 0 F F")).toEqual(new Uint8Array([0x00, 0x00, 0x0f, 0x0f]));
    });

    it("reads a longer group as whole bytes, and refuses one with half a byte over", () => {
      expect(parseHexPattern("DEAD BEEF")).toEqual(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
      expect(parseHexPattern("0x00FF;a5:B3")).toEqual(new Uint8Array([0x00, 0xff, 0xa5, 0xb3]));
      expect(parseHexPattern("123")).toBeNull();
      expect(parseHexPattern("12 345")).toBeNull();
    });

    it("should return null for pure non-hex characters", () => {
      const result = parseHexPattern("GG HH");
      expect(result).toBeNull();
    });

    it("should return null for empty string", () => {
      const result = parseHexPattern("");
      expect(result).toBeNull();
    });

    it("should return null for whitespace only", () => {
      const result = parseHexPattern("   ");
      expect(result).toBeNull();
    });

    it("should return null for null input", () => {
      const result = parseHexPattern(null as unknown as string);
      expect(result).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("should parse single byte", () => {
      const result = parseHexPattern("FF");
      expect(result).toEqual(new Uint8Array([0xff]));
    });

    it("should parse 00 byte", () => {
      const result = parseHexPattern("00");
      expect(result).toEqual(new Uint8Array([0x00]));
    });
  });
});

describe("searchHex", () => {
  const testData = new Uint8Array([
    0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, // 0-7
    0x00, 0x01, 0x02, 0x08, 0x09, 0x0a, 0x0b, 0x0c, // 8-15
    0x00, 0x01, 0x02, 0x0d, 0x0e, 0x0f, 0x10, 0x11, // 16-23
  ]);

  describe("forward search", () => {
    it("should find pattern at beginning", () => {
      const result = searchHex(testData, "00 01 02");
      expect(result.matches).toHaveLength(3);
      expect(result.matches[0].offset).toBe(0);
      expect(result.matches[1].offset).toBe(8);
      expect(result.matches[2].offset).toBe(16);
    });

    it("should find pattern at specific offset", () => {
      const result = searchHex(testData, "00 01 02", { startOffset: 1 });
      expect(result.matches).toHaveLength(2);
      expect(result.matches[0].offset).toBe(8);
    });

    it("should respect maxResults", () => {
      const result = searchHex(testData, "00 01 02", { maxResults: 2 });
      expect(result.matches).toHaveLength(2);
    });

    it("should find single byte pattern", () => {
      const result = searchHex(testData, "00");
      expect(result.matches).toHaveLength(3);
    });
  });

  describe("backward search", () => {
    it("should find pattern in reverse order", () => {
      const result = searchHex(testData, "00 01 02", { direction: "backward", startOffset: 23 });
      expect(result.matches).toHaveLength(3);
      expect(result.matches[0].offset).toBe(16);
      expect(result.matches[1].offset).toBe(8);
      expect(result.matches[2].offset).toBe(0);
    });

    it("should start from given offset backward", () => {
      const result = searchHex(testData, "00 01 02", { direction: "backward", startOffset: 10 });
      expect(result.matches).toHaveLength(2);
      expect(result.matches[0].offset).toBe(8);
      expect(result.matches[1].offset).toBe(0);
    });
  });

  describe("wrapping", () => {
    it("should wrap forward search", () => {
      const result = searchHex(testData, "00 01 02", {
        startOffset: 10,
        wrap: true,
        maxResults: 10,
      });
      // Should find at 16, then wrap to 0, 8
      expect(result.matches).toHaveLength(3);
      expect(result.wrapped).toBe(true);
    });

    it("should not wrap when disabled", () => {
      const result = searchHex(testData, "00 01 02", {
        startOffset: 17,
        wrap: false,
      });
      // Only one match after offset 17
      expect(result.matches).toHaveLength(0);
      expect(result.wrapped).toBe(false);
    });
  });

  describe("no matches", () => {
    it("should return empty array for no matches", () => {
      const result = searchHex(testData, "FF FF FF");
      expect(result.matches).toHaveLength(0);
    });

    it("should return empty for invalid pattern", () => {
      const result = searchHex(testData, "invalid");
      expect(result.matches).toHaveLength(0);
    });
  });

  describe("timing", () => {
    it("should include search time", () => {
      const result = searchHex(testData, "00 01 02");
      expect(result.searchTime).toBeGreaterThanOrEqual(0);
    });
  });
});

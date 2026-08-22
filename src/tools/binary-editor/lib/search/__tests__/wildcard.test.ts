/**
 * Tests for Wildcard Pattern Search
 *
 * Tests the wildcard search functionality including:
 * - Pattern parsing with wildcards
 * - Full byte wildcards (??)
 * - Nibble masks (?0, 0?)
 * - Search operations
 */

import {
  parseWildcardPattern,
  searchWildcard,
  findAllWildcard,
  findNextWildcard,
  findPreviousWildcard,
  isValidWildcardPattern,
  getPatternLength,
} from "../wildcard";

describe("parseWildcardPattern", () => {
  describe("exact bytes", () => {
    it("should parse exact hex bytes", () => {
      const result = parseWildcardPattern("00 FF A5");
      expect(result?.bytes).toHaveLength(3);
      expect(result?.bytes[0]).toEqual({
        type: "exact",
        value: 0x00,
        mask: 0xff,
      });
      expect(result?.bytes[1]).toEqual({
        type: "exact",
        value: 0xff,
        mask: 0xff,
      });
      expect(result?.hasWildcards).toBe(false);
    });

    it("should parse hex without spaces", () => {
      const result = parseWildcardPattern("00FFA5");
      expect(result?.bytes).toHaveLength(3);
      expect(result?.hasWildcards).toBe(false);
    });
  });

  describe("full byte wildcards (??)", () => {
    it("should parse ?? as any byte", () => {
      const result = parseWildcardPattern("00 ?? FF");
      expect(result?.bytes).toHaveLength(3);
      expect(result?.bytes[1]).toEqual({
        type: "any",
        value: 0,
        mask: 0,
      });
      expect(result?.hasWildcards).toBe(true);
    });

    it("should parse multiple ??", () => {
      const result = parseWildcardPattern("?? ?? ??");
      expect(result?.bytes).toHaveLength(3);
      expect(result?.bytes.every((b) => b.type === "any")).toBe(true);
    });

    it("should parse ?? without spaces", () => {
      const result = parseWildcardPattern("00??FF");
      expect(result?.bytes).toHaveLength(3);
      expect(result?.bytes[1].type).toBe("any");
    });
  });

  describe("high nibble wildcard (?X)", () => {
    it("should parse ?0 as match low nibble 0", () => {
      const result = parseWildcardPattern("?0");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "highMask",
        value: 0x00,
        mask: 0x0f,
      });
    });

    it("should parse ?F as match low nibble F", () => {
      const result = parseWildcardPattern("?F");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "highMask",
        value: 0x0f,
        mask: 0x0f,
      });
    });

    it("should parse ?5 as match low nibble 5", () => {
      const result = parseWildcardPattern("?5");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "highMask",
        value: 0x05,
        mask: 0x0f,
      });
    });
  });

  describe("low nibble wildcard (X?)", () => {
    it("should parse 0? as match high nibble 0", () => {
      const result = parseWildcardPattern("0?");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "lowMask",
        value: 0x00,
        mask: 0xf0,
      });
    });

    it("should parse F? as match high nibble F", () => {
      const result = parseWildcardPattern("F?");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "lowMask",
        value: 0xf0,
        mask: 0xf0,
      });
    });

    it("should parse A? as match high nibble A", () => {
      const result = parseWildcardPattern("A?");
      expect(result?.bytes).toHaveLength(1);
      expect(result?.bytes[0]).toEqual({
        type: "lowMask",
        value: 0xa0,
        mask: 0xf0,
      });
    });
  });

  describe("mixed patterns", () => {
    it("should parse mixed pattern", () => {
      const result = parseWildcardPattern("00 ?? ?F A?");
      expect(result?.bytes).toHaveLength(4);
      expect(result?.bytes[0].type).toBe("exact");
      expect(result?.bytes[1].type).toBe("any");
      expect(result?.bytes[2].type).toBe("highMask");
      expect(result?.bytes[3].type).toBe("lowMask");
      expect(result?.hasWildcards).toBe(true);
    });

    it("should handle display pattern", () => {
      const result = parseWildcardPattern("00 ?? FF");
      expect(result?.displayPattern).toBe("00 ?? FF");
    });
  });

  describe("invalid patterns", () => {
    it("should return null for empty string", () => {
      expect(parseWildcardPattern("")).toBeNull();
    });

    it("should return null for null input", () => {
      expect(parseWildcardPattern(null as unknown as string)).toBeNull();
    });

    it("should return null for invalid hex", () => {
      expect(parseWildcardPattern("GG")).toBeNull();
    });

    it("should return null for odd-length pattern", () => {
      // Single character that's not a valid pair
      expect(parseWildcardPattern("0")).toBeNull();
    });

    it("should return null when a pair contains a non-hex character", () => {
      // parseInt("1G", 16) is 1; the pattern must not silently become 0x01
      expect(parseWildcardPattern("1G")).toBeNull();
      expect(parseWildcardPattern("00 1G")).toBeNull();
      expect(parseWildcardPattern("?G")).toBeNull();
      expect(parseWildcardPattern("G?")).toBeNull();
    });
  });
});

describe("searchWildcard", () => {
  const testData = new Uint8Array([
    0x00, 0x10, 0x20, 0x30, // Different high nibbles, low nibble 0
    0x0f, 0x1f, 0x2f, 0x3f, // Different high nibbles, low nibble F
    0x00, 0x01, 0x02, 0x03, // Sequential
    0xa0, 0xa5, 0xaf, 0xab, // A? pattern
  ]);

  describe("exact pattern search", () => {
    it("should find exact patterns", () => {
      const result = searchWildcard(testData, "00 10 20");
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].offset).toBe(0);
    });
  });

  describe("full wildcard (??) search", () => {
    it("should find patterns with any byte", () => {
      // 00 ?? 02 should match 00 01 02
      const result = searchWildcard(testData, "00 ?? 02");
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].offset).toBe(8);
    });

    it("should find multiple matches with wildcards", () => {
      // ?0 should match 00, 10, 20, 30, A0
      const result = searchWildcard(testData, "?0");
      expect(result.matches.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe("high nibble wildcard (?X) search", () => {
    it("should match bytes with specific low nibble", () => {
      // ?F should match 0F, 1F, 2F, 3F, AF
      const result = searchWildcard(testData, "?F");
      expect(result.matches.length).toBeGreaterThanOrEqual(4);
    });

    it("should match sequence with high wildcard", () => {
      // ?0 ?1 ?2 should match 00 01 02
      const result = searchWildcard(testData, "?0 ?1 ?2");
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].offset).toBe(8);
    });
  });

  describe("low nibble wildcard (X?) search", () => {
    it("should match bytes with specific high nibble", () => {
      // A? should match A0, A5, AF, AB
      const result = searchWildcard(testData, "A?");
      expect(result.matches).toHaveLength(4);
    });

    it("should match sequence with low wildcard", () => {
      // A? A? should match A0 A5, A5 AF, AF AB
      const result = searchWildcard(testData, "A? A?");
      expect(result.matches).toHaveLength(3);
    });
  });

  describe("direction and wrapping", () => {
    it("should search backward", () => {
      const result = searchWildcard(testData, "A?", {
        direction: "backward",
        startOffset: 15,
      });
      expect(result.matches).toHaveLength(4);
      expect(result.matches[0].offset).toBe(15); // AB
    });

    it("should wrap around", () => {
      const result = searchWildcard(testData, "00", {
        startOffset: 10,
        wrap: true,
        maxResults: 10,
      });
      expect(result.wrapped).toBe(true);
    });
  });

  describe("no matches", () => {
    it("should return empty for no matches", () => {
      const result = searchWildcard(testData, "FF FF FF");
      expect(result.matches).toHaveLength(0);
    });
  });
});

describe("findAllWildcard", () => {
  const data = new Uint8Array([0x00, 0x10, 0x20, 0x30, 0x40]);

  it("should find all matches", () => {
    const matches = findAllWildcard(data, "?0");
    expect(matches).toHaveLength(5);
  });

  it("should respect maxResults", () => {
    const matches = findAllWildcard(data, "?0", 3);
    expect(matches).toHaveLength(3);
  });
});

describe("findNextWildcard", () => {
  const data = new Uint8Array([0x00, 0x10, 0x20, 0x30, 0x40]);

  it("should find next match", () => {
    const match = findNextWildcard(data, "?0", 0);
    expect(match?.offset).toBe(0);
  });

  it("should find from offset", () => {
    const match = findNextWildcard(data, "?0", 1);
    expect(match?.offset).toBe(1);
  });

  it("should wrap around", () => {
    const match = findNextWildcard(data, "00", 3, true);
    expect(match?.offset).toBe(0);
  });
});

describe("findPreviousWildcard", () => {
  const data = new Uint8Array([0x00, 0x10, 0x20, 0x30, 0x40]);

  it("should find previous match", () => {
    const match = findPreviousWildcard(data, "?0", 4);
    expect(match?.offset).toBe(4);
  });

  it("should wrap around", () => {
    const match = findPreviousWildcard(data, "40", 0, true);
    expect(match?.offset).toBe(4);
  });
});

describe("isValidWildcardPattern", () => {
  it("should return true for valid patterns", () => {
    expect(isValidWildcardPattern("00 FF")).toBe(true);
    expect(isValidWildcardPattern("?? ?? ??")).toBe(true);
    expect(isValidWildcardPattern("?F A?")).toBe(true);
  });

  it("should return false for invalid patterns", () => {
    expect(isValidWildcardPattern("")).toBe(false);
    expect(isValidWildcardPattern("GG")).toBe(false);
    expect(isValidWildcardPattern("invalid")).toBe(false);
  });
});

describe("getPatternLength", () => {
  it("should return correct length", () => {
    expect(getPatternLength("00 FF")).toBe(2);
    expect(getPatternLength("?? ?? ?? ??")).toBe(4);
    expect(getPatternLength("00FFA5")).toBe(3);
  });

  it("should return 0 for invalid pattern", () => {
    expect(getPatternLength("")).toBe(0);
    expect(getPatternLength("invalid")).toBe(0);
  });
});

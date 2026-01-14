/**
 * Tests for ASCII Text Search
 *
 * Tests the text search functionality including:
 * - Case sensitivity
 * - Whole word matching
 * - String extraction
 * - Edge cases
 */

import {
  textToBytes,
  searchText,
  findAllText,
  findNextText,
  findPreviousText,
  countTextMatches,
  extractStrings,
} from "../textSearch";

describe("textToBytes", () => {
  it("should convert ASCII text to bytes", () => {
    const result = textToBytes("Hello");
    expect(result).toEqual(new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f]));
  });

  it("should handle single character", () => {
    const result = textToBytes("A");
    expect(result).toEqual(new Uint8Array([0x41]));
  });

  it("should handle empty string", () => {
    const result = textToBytes("");
    expect(result).toEqual(new Uint8Array(0));
  });

  it("should handle space character", () => {
    const result = textToBytes(" ");
    expect(result).toEqual(new Uint8Array([0x20]));
  });

  it("should handle numbers", () => {
    const result = textToBytes("123");
    expect(result).toEqual(new Uint8Array([0x31, 0x32, 0x33]));
  });

  it("should handle special characters", () => {
    const result = textToBytes("!@#");
    expect(result).toEqual(new Uint8Array([0x21, 0x40, 0x23]));
  });
});

describe("searchText", () => {
  // "Hello World Test Hello"
  const testData = new Uint8Array([
    0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x20, // "Hello "
    0x57, 0x6f, 0x72, 0x6c, 0x64, 0x20, // "World "
    0x54, 0x65, 0x73, 0x74, 0x20, // "Test "
    0x48, 0x65, 0x6c, 0x6c, 0x6f, // "Hello"
  ]);

  describe("case-insensitive search", () => {
    it("should find text case-insensitively", () => {
      const result = searchText(testData, "hello", { caseSensitive: false });
      expect(result.matches).toHaveLength(2);
      expect(result.matches[0].offset).toBe(0);
      expect(result.matches[1].offset).toBe(17);
    });

    it("should find mixed case pattern", () => {
      const result = searchText(testData, "HELLO", { caseSensitive: false });
      expect(result.matches).toHaveLength(2);
    });
  });

  describe("case-sensitive search", () => {
    it("should find exact case match", () => {
      const result = searchText(testData, "Hello", { caseSensitive: true });
      expect(result.matches).toHaveLength(2);
    });

    it("should not find different case", () => {
      const result = searchText(testData, "hello", { caseSensitive: true });
      expect(result.matches).toHaveLength(0);
    });
  });

  describe("whole word matching", () => {
    it("should find whole word matches", () => {
      const result = searchText(testData, "Hello", {
        caseSensitive: true,
        wholeWord: true,
      });
      expect(result.matches).toHaveLength(2);
    });

    it("should not match partial words", () => {
      const result = searchText(testData, "ell", { wholeWord: true });
      expect(result.matches).toHaveLength(0);
    });

    it("should handle word boundaries correctly", () => {
      const result = searchText(testData, "World", { wholeWord: true });
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].offset).toBe(6);
    });
  });

  describe("direction and wrapping", () => {
    it("should search forward from offset", () => {
      const result = searchText(testData, "Hello", { startOffset: 5 });
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].offset).toBe(17);
    });

    it("should search backward", () => {
      const result = searchText(testData, "Hello", {
        direction: "backward",
        startOffset: 20,
      });
      expect(result.matches).toHaveLength(2);
      expect(result.matches[0].offset).toBe(17);
    });

    it("should wrap around forward", () => {
      const result = searchText(testData, "Hello", {
        startOffset: 20,
        wrap: true,
      });
      expect(result.wrapped).toBe(true);
    });
  });

  describe("timing and results", () => {
    it("should include search time", () => {
      const result = searchText(testData, "Hello");
      expect(result.searchTime).toBeGreaterThanOrEqual(0);
    });

    it("should return empty for no matches", () => {
      const result = searchText(testData, "xyz");
      expect(result.matches).toHaveLength(0);
    });

    it("should return empty for empty pattern", () => {
      const result = searchText(testData, "");
      expect(result.matches).toHaveLength(0);
    });
  });
});

describe("findAllText", () => {
  const data = new Uint8Array([
    0x41, 0x42, 0x43, 0x20, 0x41, 0x42, 0x43, // "ABC ABC"
  ]);

  it("should find all occurrences", () => {
    const matches = findAllText(data, "ABC");
    expect(matches).toHaveLength(2);
    expect(matches.map((m) => m.offset)).toEqual([0, 4]);
  });

  it("should respect case sensitivity option", () => {
    const matches = findAllText(data, "abc", { caseSensitive: false });
    expect(matches).toHaveLength(2);
  });
});

describe("findNextText", () => {
  const data = new Uint8Array([
    0x41, 0x42, 0x43, 0x20, 0x41, 0x42, 0x43, // "ABC ABC"
  ]);

  it("should find next occurrence", () => {
    const match = findNextText(data, "ABC", 0);
    expect(match?.offset).toBe(0);
  });

  it("should find from offset", () => {
    const match = findNextText(data, "ABC", 1);
    expect(match?.offset).toBe(4);
  });

  it("should wrap around", () => {
    const match = findNextText(data, "ABC", 5, { wrap: true });
    expect(match?.offset).toBe(0);
  });
});

describe("findPreviousText", () => {
  const data = new Uint8Array([
    0x41, 0x42, 0x43, 0x20, 0x41, 0x42, 0x43, // "ABC ABC"
  ]);

  it("should find previous occurrence", () => {
    const match = findPreviousText(data, "ABC", 6);
    expect(match?.offset).toBe(4);
  });

  it("should wrap around from end to find last match", () => {
    // Use data where the pattern doesn't start at offset 0
    // "XY ABC XY ABC XY" - ABC at offsets 3 and 10
    const data2 = new Uint8Array([
      0x58, 0x59, 0x20, // "XY "
      0x41, 0x42, 0x43, 0x20, // "ABC "
      0x58, 0x59, 0x20, // "XY "
      0x41, 0x42, 0x43, 0x20, // "ABC "
      0x58, 0x59, // "XY"
    ]);
    const match = findPreviousText(data2, "ABC", 2, { wrap: true });
    // Should wrap and find the last ABC
    expect(match?.offset).toBe(10);
  });
});

describe("countTextMatches", () => {
  const data = new Uint8Array([
    0x41, 0x42, 0x43, 0x20, 0x41, 0x42, 0x43, // "ABC ABC"
  ]);

  it("should count all occurrences", () => {
    const count = countTextMatches(data, "ABC");
    expect(count).toBe(2);
  });

  it("should return 0 for no matches", () => {
    const count = countTextMatches(data, "XYZ");
    expect(count).toBe(0);
  });
});

describe("extractStrings", () => {
  it("should extract printable strings", () => {
    const data = new Uint8Array([
      0x00, 0x00, // padding
      0x48, 0x65, 0x6c, 0x6c, 0x6f, // "Hello"
      0x00, 0x00, // padding
      0x57, 0x6f, 0x72, 0x6c, 0x64, // "World"
      0x00, // padding
    ]);

    const strings = extractStrings(data, 4);
    expect(strings).toHaveLength(2);
    expect(strings[0].text).toBe("Hello");
    expect(strings[0].offset).toBe(2);
    expect(strings[1].text).toBe("World");
    expect(strings[1].offset).toBe(9);
  });

  it("should respect minimum length", () => {
    const data = new Uint8Array([
      0x41, 0x42, 0x43, // "ABC" (3 chars)
      0x00,
      0x41, 0x42, 0x43, 0x44, 0x45, // "ABCDE" (5 chars)
    ]);

    const strings4 = extractStrings(data, 4);
    expect(strings4).toHaveLength(1);
    expect(strings4[0].text).toBe("ABCDE");

    const strings2 = extractStrings(data, 2);
    expect(strings2).toHaveLength(2);
  });

  it("should handle string at end of data", () => {
    const data = new Uint8Array([
      0x00,
      0x48, 0x65, 0x6c, 0x6c, 0x6f, // "Hello" at end
    ]);

    const strings = extractStrings(data, 4);
    expect(strings).toHaveLength(1);
    expect(strings[0].text).toBe("Hello");
  });

  it("should include whitespace in strings", () => {
    const data = new Uint8Array([
      0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x20, 0x57, 0x6f, 0x72, 0x6c, 0x64, // "Hello World"
    ]);

    const strings = extractStrings(data, 4);
    expect(strings).toHaveLength(1);
    expect(strings[0].text).toBe("Hello World");
  });

  it("should return empty array for no strings", () => {
    const data = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
    const strings = extractStrings(data, 4);
    expect(strings).toHaveLength(0);
  });
});

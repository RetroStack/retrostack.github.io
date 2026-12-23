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

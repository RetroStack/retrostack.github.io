/**
 * Tests for Cross-Navigation Utilities
 *
 * @module lib/binary-editor/utils/__tests__/crossNavigation.test
 */

import {
  parseHighlightParams,
  buildHighlightUrl,
  isFromCharacterEditor,
  isFromBinaryEditor,
} from "../crossNavigation";

describe("parseHighlightParams", () => {
  it("returns null for missing highlight param", () => {
    const params = new URLSearchParams("");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("returns null for empty highlight param", () => {
    const params = new URLSearchParams("highlight=");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("parses decimal ranges", () => {
    const params = new URLSearchParams("highlight=100-200");
    expect(parseHighlightParams(params)).toEqual({ start: 100, end: 200 });
  });

  it("parses hex ranges with 0x prefix", () => {
    const params = new URLSearchParams("highlight=0x100-0x200");
    expect(parseHighlightParams(params)).toEqual({ start: 256, end: 512 });
  });

  it("parses hex ranges with uppercase", () => {
    const params = new URLSearchParams("highlight=0xABCD-0xFFFF");
    expect(parseHighlightParams(params)).toEqual({ start: 0xABCD, end: 0xFFFF });
  });

  it("parses mixed decimal and hex", () => {
    const params = new URLSearchParams("highlight=0x100-512");
    expect(parseHighlightParams(params)).toEqual({ start: 256, end: 512 });
  });

  it("returns null for invalid format", () => {
    const params = new URLSearchParams("highlight=invalid");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("returns null for missing end value", () => {
    const params = new URLSearchParams("highlight=100-");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("returns null for missing start value", () => {
    const params = new URLSearchParams("highlight=-200");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("returns null when end is less than start", () => {
    const params = new URLSearchParams("highlight=200-100");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("returns null for negative start", () => {
    const params = new URLSearchParams("highlight=-100-200");
    expect(parseHighlightParams(params)).toBeNull();
  });

  it("handles equal start and end", () => {
    const params = new URLSearchParams("highlight=100-100");
    expect(parseHighlightParams(params)).toEqual({ start: 100, end: 100 });
  });
});

describe("buildHighlightUrl", () => {
  it("builds URL with hex offsets", () => {
    const url = buildHighlightUrl("/tools/binary-rom-editor/edit", 256, 512);
    expect(url).toBe("/tools/binary-rom-editor/edit?highlight=0x100-0x200");
  });

  it("handles zero start offset", () => {
    const url = buildHighlightUrl("/tools/binary-rom-editor/edit", 0, 255);
    expect(url).toBe("/tools/binary-rom-editor/edit?highlight=0x0-0xFF");
  });

  it("handles large offsets", () => {
    const url = buildHighlightUrl("/tools/binary-rom-editor/edit", 0x10000, 0x1FFFF);
    expect(url).toBe("/tools/binary-rom-editor/edit?highlight=0x10000-0x1FFFF");
  });
});

describe("isFromCharacterEditor", () => {
  it("returns true when source is char-editor", () => {
    const params = new URLSearchParams("source=char-editor");
    expect(isFromCharacterEditor(params)).toBe(true);
  });

  it("returns false when source is binary-editor", () => {
    const params = new URLSearchParams("source=binary-editor");
    expect(isFromCharacterEditor(params)).toBe(false);
  });

  it("returns false when source is missing", () => {
    const params = new URLSearchParams("");
    expect(isFromCharacterEditor(params)).toBe(false);
  });

  it("returns false for other source values", () => {
    const params = new URLSearchParams("source=other");
    expect(isFromCharacterEditor(params)).toBe(false);
  });
});

describe("isFromBinaryEditor", () => {
  it("returns true when source is binary-editor", () => {
    const params = new URLSearchParams("source=binary-editor");
    expect(isFromBinaryEditor(params)).toBe(true);
  });

  it("returns false when source is char-editor", () => {
    const params = new URLSearchParams("source=char-editor");
    expect(isFromBinaryEditor(params)).toBe(false);
  });

  it("returns false when source is missing", () => {
    const params = new URLSearchParams("");
    expect(isFromBinaryEditor(params)).toBe(false);
  });

  it("returns false for other source values", () => {
    const params = new URLSearchParams("source=other");
    expect(isFromBinaryEditor(params)).toBe(false);
  });
});

/**
 * Tests for the character ROM handoff protocol.
 *
 * Split out of `binary-editor/lib/utils/__tests__/crossNavigation.test.ts` when
 * the read side of the handoff moved into core. The write side - which depends
 * on the binary editor's region detection and transfer limit - keeps its tests
 * in that file.
 */

import { parseHighlightParams, isFromBinaryEditor } from "@/core/lib/rom/handoff";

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

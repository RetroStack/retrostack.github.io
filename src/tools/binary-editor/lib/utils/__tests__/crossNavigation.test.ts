/**
 * Tests for Cross-Navigation Utilities
 *
 * @module lib/binary-editor/utils/__tests__/crossNavigation.test
 */

import {
  parseHighlightParams,
  isFromBinaryEditor,
  navigateToCharacterEditor,
  getCharacterEditorNavData,
  getNavDataBytes,
} from "../crossNavigation";
import type { CharacterRomRegion } from "../../analysis/characterRom";
import {
  BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF,
  SESSION_TRANSFER_LIMIT,
} from "@/tools/binary-editor/lib/storage/keys";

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

describe("navigateToCharacterEditor", () => {
  const region = (startOffset: number, endOffset: number): CharacterRomRegion => ({
    startOffset,
    endOffset,
    config: { width: 8, height: 8, bytesPerChar: 8, commonCounts: [], description: "8x8" },
    confidence: 1,
    characterCount: (endOffset - startOffset) / 8,
    reason: "test",
  });
  const navigate = jest.fn();

  beforeEach(() => {
    sessionStorage.clear();
    navigate.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("stores the region under the shared key and navigates to the trailing-slash import URL", () => {
    const source = Uint8Array.from({ length: 64 }, (_, i) => i);

    expect(navigateToCharacterEditor(source, region(16, 32), "rom.bin", navigate)).toBe(true);

    expect(navigate).toHaveBeenCalledWith("/tools/character-rom-editor/import/binary/?source=binary-editor");
    const stored = JSON.parse(sessionStorage.getItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF) ?? "null");
    expect(stored).toMatchObject({ fileName: "rom.bin (region 0x10)", width: 8, height: 8, sourceOffset: 16, sourceEndOffset: 32 });

    const navData = getCharacterEditorNavData();
    expect(navData).not.toBeNull();
    expect(Array.from(getNavDataBytes(navData!) ?? [])).toEqual(Array.from(source.subarray(16, 32)));
    expect(sessionStorage.getItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF)).toBeNull();
  });

  it("refuses a region over the session transfer limit without writing or navigating", () => {
    const source = new Uint8Array(SESSION_TRANSFER_LIMIT + 8);

    expect(navigateToCharacterEditor(source, region(0, SESSION_TRANSFER_LIMIT + 8), "big.bin", navigate)).toBe(false);

    expect(sessionStorage.getItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF)).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("reports a refused write instead of navigating to an empty import", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });

    expect(navigateToCharacterEditor(new Uint8Array(64), region(0, 64), "rom.bin", navigate)).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});

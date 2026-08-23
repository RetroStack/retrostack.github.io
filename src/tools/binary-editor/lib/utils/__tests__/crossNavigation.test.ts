/**
 * Tests for Cross-Navigation Utilities
 *
 * @module lib/binary-editor/utils/__tests__/crossNavigation.test
 */

import { navigateToCharacterEditor } from "../crossNavigation";
import {
  CHARACTER_EDITOR_HANDOFF_KEY,
  getCharacterEditorNavData,
  getNavDataBytes,
} from "@/core/lib/rom/handoff";
import type { CharacterRomRegion } from "../../analysis/characterRom";
import {
  BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF,
  SESSION_TRANSFER_LIMIT,
} from "@/tools/binary-editor/lib/storage/keys";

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

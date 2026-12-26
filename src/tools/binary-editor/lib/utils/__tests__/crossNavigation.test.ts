/**
 * Tests for Cross-Navigation Utilities
 *
 * @module lib/binary-editor/utils/__tests__/crossNavigation.test
 */

import { navigateToCharacterEditor } from "../crossNavigation";
import {
  getCharacterEditorNavData,
  getNavDataBytes,
  takeReturnFile,
} from "@/core/lib/rom/handoff";
import { ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION } from "@/core/lib/storage/keys";
import type { CharacterRomRegion } from "@/tools/binary-editor/lib/analysis/characterRom";
import { SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";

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
    const stored = JSON.parse(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION) ?? "null");
    expect(stored).toMatchObject({ fileName: "rom.bin (region 0x10)", width: 8, height: 8, sourceOffset: 16, sourceEndOffset: 32 });

    const navData = getCharacterEditorNavData();
    expect(navData).not.toBeNull();
    expect(Array.from(getNavDataBytes(navData!) ?? [])).toEqual(Array.from(source.subarray(16, 32)));
    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION)).toBeNull();
  });

  /*
   * The region went without a word of where it was from, so the import page's
   * "Back to Binary Editor" could only lead to an empty editor.
   */
  describe("the way back", () => {
    const source = Uint8Array.from({ length: 64 }, (_, i) => i);

    it("names the library document the region is from", () => {
      expect(navigateToCharacterEditor(source, region(16, 32), "rom.bin", navigate, { documentId: "doc-1" })).toBe(true);

      expect(getCharacterEditorNavData()).toMatchObject({ documentId: "doc-1", sourceOffset: 16, sourceEndOffset: 32 });
      // The document is in the library: there is nothing to keep beside it.
      expect(takeReturnFile()).toBeNull();
    });

    it("keeps the whole file where the library holds no document, with where its bytes go", () => {
      expect(navigateToCharacterEditor(source, region(16, 32), "rom.hex", navigate, { addresses: { baseAddress: 0xc000 } })).toBe(true);

      const navData = getCharacterEditorNavData();
      expect(navData).toMatchObject({ fileKept: true });
      expect(navData).not.toHaveProperty("documentId");
      const kept = takeReturnFile();
      expect(kept).toMatchObject({ fileName: "rom.hex", addresses: { baseAddress: 0xc000 } });
      expect(Array.from(atob(kept!.data), (char) => char.charCodeAt(0))).toEqual(Array.from(source));
    });

    it("still hands the region over when the file is too large to keep, and says it was not kept", () => {
      const large = new Uint8Array(SESSION_TRANSFER_LIMIT + 64);

      expect(navigateToCharacterEditor(large, region(0, 64), "large.bin", navigate)).toBe(true);

      expect(getCharacterEditorNavData()).toMatchObject({ fileKept: false });
      expect(takeReturnFile()).toBeNull();
      expect(navigate).toHaveBeenCalledTimes(1);
    });
  });

  it("refuses a region over the session transfer limit without writing or navigating", () => {
    const source = new Uint8Array(SESSION_TRANSFER_LIMIT + 8);

    expect(navigateToCharacterEditor(source, region(0, SESSION_TRANSFER_LIMIT + 8), "big.bin", navigate)).toBe(false);

    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION)).toBeNull();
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

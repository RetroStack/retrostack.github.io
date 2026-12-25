/**
 * Tests for the character ROM handoff protocol.
 *
 * Split out of `binary-editor/lib/utils/__tests__/crossNavigation.test.ts` when
 * the read side of the handoff moved into core. The write side - which depends
 * on the binary editor's region detection and transfer limit - keeps its tests
 * in that file.
 */

import {
  parseHighlightParams,
  isFromBinaryEditor,
  setPendingFile,
  takePendingFile,
  setCharacterEditorNavData,
  getCharacterEditorNavData,
} from "@/core/lib/rom/handoff";
import { ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION } from "@/core/lib/storage/keys";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";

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

describe("pending file hand-off", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  // A HEX or S-record file is decoded before it is staged; where it said its bytes go has to travel with them.
  it("carries where the file said its bytes go, and consumes that too", () => {
    setPendingFile("AAEC", "rom.hex", { baseAddress: 0xc000, entryPoint: 0xc002, header: "HDR" });

    expect(takePendingFile()).toEqual({ data: "AAEC", fileName: "rom.hex", addresses: { baseAddress: 0xc000, entryPoint: 0xc002, header: "HDR" } });
    expect(sessionStorage.length).toBe(0);
  });

  it("does not hand one file's addresses to the next", () => {
    setPendingFile("AAEC", "rom.hex", { baseAddress: 0xc000 });
    setPendingFile("AAEC", "rom.bin");

    expect(takePendingFile()).toEqual({ data: "AAEC", fileName: "rom.bin" });
  });

  it("takes the file without addresses that are not addresses", () => {
    setPendingFile("AAEC", "rom.hex", { baseAddress: 0xc000 });
    const key = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)!).find((name) => sessionStorage.getItem(name)?.includes("49152"))!;

    sessionStorage.setItem(key, JSON.stringify({ baseAddress: -1, entryPoint: "C000", header: 7 }));
    expect(takePendingFile()).toEqual({ data: "AAEC", fileName: "rom.hex" });

    setPendingFile("AAEC", "rom.hex", { baseAddress: 0xc000 });
    sessionStorage.setItem(key, "{not json");
    expect(takePendingFile()).toEqual({ data: "AAEC", fileName: "rom.hex" });
  });

  it("stages a file for the edit page and consumes it on read", () => {
    setPendingFile("AAEC", "rom.bin");
    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE)).toBe("AAEC");

    expect(takePendingFile()).toEqual({ data: "AAEC", fileName: "rom.bin" });

    // Consumed: a refresh of the edit page must not re-import the same file.
    expect(takePendingFile()).toBeNull();
    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE)).toBeNull();
    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME)).toBeNull();
  });

  it("reports nothing pending when only half the entry is present", () => {
    sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE, "AAEC");
    expect(takePendingFile()).toBeNull();
  });

  it("lets a refused write propagate so the caller can name the cause", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(() => setPendingFile("AAEC", "rom.bin")).toThrow(DOMException);
    jest.restoreAllMocks();
  });
});

describe("character editor region hand-off", () => {
  const navData = { data: "AAEC", fileName: "rom.bin (region 0x0)", width: 8, height: 8, sourceOffset: 0, sourceEndOffset: 3 };

  beforeEach(() => {
    sessionStorage.clear();
  });

  it("writes the region under the shared key and consumes it on read", () => {
    expect(setCharacterEditorNavData(navData)).toBe(true);
    expect(JSON.parse(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION) ?? "null")).toEqual(navData);
    // The key itself: a tab that loaded before a deploy still writes under it.
    expect(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION).toBe("binary-editor-to-char-editor");

    expect(getCharacterEditorNavData()).toEqual(navData);
    expect(getCharacterEditorNavData()).toBeNull();
  });

  /*
   * The entry was removed after it was parsed, so one that does not parse was
   * never removed: it was read again, and failed again, on every visit to the
   * import page for as long as the tab lived.
   */
  it("consumes an entry that cannot be read, once, and says it was dropped", () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION, "{not json");

    expect(getCharacterEditorNavData()).toBeNull();

    expect(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION)).toBeNull();
    expect(warned).toHaveBeenCalledTimes(1);
    expect(warned).toHaveBeenCalledWith("[storage] the region handed over from the Binary ROM Editor could not be read and is dropped:", expect.any(SyntaxError));

    // Gone: a second visit finds nothing, and has nothing to say.
    expect(getCharacterEditorNavData()).toBeNull();
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });

  it("returns false instead of throwing when the write is refused", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(setCharacterEditorNavData(navData)).toBe(false);
    jest.restoreAllMocks();
    expect(getCharacterEditorNavData()).toBeNull();
  });
});

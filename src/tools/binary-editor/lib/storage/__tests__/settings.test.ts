/**
 * The binary editor's settings: how the hex view is shown, and the files
 * opened most recently.
 */
import { createAsyncMemoryStorage } from "@/core/lib/storage/interfaces";
import type { ISettingsStorage } from "@/tools/binary-editor/lib/storage/interfaces";
import {
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY,
  BINARY_EDITOR_STORAGE_KEY_TEMPLATES,
  MAX_RECENT_FILES,
  MAX_SEARCH_HISTORY,
} from "@/tools/binary-editor/lib/storage/keys";
import { createSettingsStorage } from "@/tools/binary-editor/lib/storage/settings";
import { DEFAULT_DISPLAY_SETTINGS, DEFAULT_SEARCH_QUERY, type DisplaySettings, type RomTemplate, type SearchQuery } from "@/tools/binary-editor/lib/types";

function settings() {
  const stored = createAsyncMemoryStorage();
  return { stored, storage: createSettingsStorage(stored) };
}

describe("display settings", () => {
  it("are none until some are saved, and then the ones saved", async () => {
    const { storage } = settings();
    expect(await storage.getDisplaySettings()).toBeNull();

    const chosen: DisplaySettings = { ...DEFAULT_DISPLAY_SETTINGS, bytesPerRow: 8 };
    await storage.setDisplaySettings(chosen);

    expect(await storage.getDisplaySettings()).toEqual(chosen);
  });

  it("are none when what is stored cannot be read", async () => {
    const { stored, storage } = settings();
    await stored.setItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY, "{not json");

    expect(await storage.getDisplaySettings()).toBeNull();
  });
});

describe("recent files", () => {
  const names = async (storage: ReturnType<typeof createSettingsStorage>) => (await storage.getRecentFiles()).map((file) => file.name);

  it("are none to begin with, and none when what is stored cannot be read", async () => {
    const { stored, storage } = settings();
    expect(await storage.getRecentFiles()).toEqual([]);

    await stored.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, "[broken");
    expect(await storage.getRecentFiles()).toEqual([]);
  });

  it("list the latest opened first, with when it was opened", async () => {
    const { storage } = settings();
    jest.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);

    await storage.addRecentFile("a", "kernal.bin");
    await storage.addRecentFile("b", "basic.bin");

    expect(await storage.getRecentFiles()).toEqual([
      { id: "b", name: "basic.bin", openedAt: 1_700_000_000_000 },
      { id: "a", name: "kernal.bin", openedAt: 1_700_000_000_000 },
    ]);
    jest.restoreAllMocks();
  });

  it("move a file opened again to the front, under its new name, without listing it twice", async () => {
    const { storage } = settings();
    await storage.addRecentFile("a", "kernal.bin");
    await storage.addRecentFile("b", "basic.bin");

    await storage.addRecentFile("a", "kernal-v3.bin");

    expect(await names(storage)).toEqual(["kernal-v3.bin", "basic.bin"]);
  });

  it("keep the ten latest and let the oldest go", async () => {
    const { storage } = settings();

    for (let i = 1; i <= MAX_RECENT_FILES + 2; i++) await storage.addRecentFile(`id-${i}`, `file-${i}`);

    const kept = await names(storage);
    expect(kept).toHaveLength(MAX_RECENT_FILES);
    expect(kept[0]).toBe(`file-${MAX_RECENT_FILES + 2}`);
    expect(kept).not.toContain("file-1");
    expect(kept).not.toContain("file-2");
  });

  it("are none again once cleared", async () => {
    const { storage } = settings();
    await storage.addRecentFile("a", "kernal.bin");

    await storage.clearRecentFiles();

    expect(await storage.getRecentFiles()).toEqual([]);
  });
});

describe("recent files, one at a time", () => {
  it("drop the one named and keep the rest in order", async () => {
    const { storage } = settings();
    await storage.addRecentFile("a", "kernal.bin");
    await storage.addRecentFile("b", "basic.bin");
    await storage.addRecentFile("c", "chargen.bin");

    await storage.removeRecentFile("b");

    expect((await storage.getRecentFiles()).map((file) => file.id)).toEqual(["c", "a"]);
  });
});

/*
 * The interface has promised a search history since the editor was written,
 * and the storage had no such methods: nothing remembered a search.
 */
describe("search history", () => {
  const hex = (pattern: string): SearchQuery => ({ ...DEFAULT_SEARCH_QUERY, pattern });

  it("is empty to begin with, and when what is stored cannot be read", async () => {
    const { stored, storage } = settings();
    expect(await storage.getSearchHistory()).toEqual([]);

    await stored.setItem(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY, "{not json");
    expect(await storage.getSearchHistory()).toEqual([]);
    await stored.setItem(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY, JSON.stringify({ pattern: "FF" }));
    expect(await storage.getSearchHistory()).toEqual([]);
  });

  it("lists the latest search first, as it was made", async () => {
    const { storage } = settings();

    await storage.addSearchHistory(hex("FF 00"));
    await storage.addSearchHistory({ ...hex("BASIC"), type: "text", caseSensitive: true });

    expect(await storage.getSearchHistory()).toEqual([{ ...hex("BASIC"), type: "text", caseSensitive: true }, hex("FF 00")]);
  });

  it("moves a search made again to the front, without listing it twice", async () => {
    const { storage } = settings();
    await storage.addSearchHistory(hex("FF 00"));
    await storage.addSearchHistory(hex("A9"));

    await storage.addSearchHistory(hex("FF 00"));

    expect((await storage.getSearchHistory()).map((query) => query.pattern)).toEqual(["FF 00", "A9"]);
    // The same characters as text are another search.
    await storage.addSearchHistory({ ...hex("A9"), type: "text" });
    expect((await storage.getSearchHistory()).map((query) => `${query.type} ${query.pattern}`)).toEqual(["text A9", "hex FF 00", "hex A9"]);
  });

  it("keeps the twenty latest and lets the oldest go", async () => {
    const { storage } = settings();
    for (let i = 1; i <= MAX_SEARCH_HISTORY + 2; i++) await storage.addSearchHistory(hex(i.toString(16).padStart(2, "0")));

    const kept = (await storage.getSearchHistory()).map((query) => query.pattern);

    expect(kept).toHaveLength(MAX_SEARCH_HISTORY);
    expect(kept[0]).toBe((MAX_SEARCH_HISTORY + 2).toString(16).padStart(2, "0"));
    expect(kept).not.toContain("01");
  });

  it("is empty again once cleared", async () => {
    const { storage } = settings();
    await storage.addSearchHistory(hex("FF"));

    await storage.clearSearchHistory();

    expect(await storage.getSearchHistory()).toEqual([]);
  });
});

describe("the user's own ROM templates", () => {
  it("are none until some are kept, and then the ones kept", async () => {
    const { stored, storage } = settings();
    expect(await storage.getUserTemplates()).toEqual([]);
    const template: RomTemplate = { id: "mine", name: "Mine", description: "", extensions: [".bin"], regions: [{ name: "All", type: "data", color: "#ffb800", offset: 0, size: 16 }] };

    await storage.setUserTemplates([template]);

    expect(await storage.getUserTemplates()).toEqual([template]);
    await stored.setItem(BINARY_EDITOR_STORAGE_KEY_TEMPLATES, "{not json");
    expect(await storage.getUserTemplates()).toEqual([]);
  });
});

// The storage is what the interface says it is: the two had drifted apart, and nothing held them together.
describe("the settings storage and its interface", () => {
  it("has every method the interface names", () => {
    const storage: ISettingsStorage = settings().storage;

    expect(Object.keys(storage).sort()).toEqual([
      "addRecentFile",
      "addSearchHistory",
      "clearRecentFiles",
      "clearSearchHistory",
      "getDisplaySettings",
      "getRecentFiles",
      "getSearchHistory",
      "getUserTemplates",
      "removeRecentFile",
      "setDisplaySettings",
      "setUserTemplates",
    ]);
  });
});

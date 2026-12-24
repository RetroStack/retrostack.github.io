/**
 * The binary editor's settings: how the hex view is shown, and the files
 * opened most recently.
 */
import { createAsyncMemoryStorage } from "@/core/lib/storage/interfaces";
import { BINARY_EDITOR_STORAGE_KEY_DISPLAY, BINARY_EDITOR_STORAGE_KEY_RECENT, MAX_RECENT_FILES } from "@/tools/binary-editor/lib/storage/keys";
import { createSettingsStorage } from "@/tools/binary-editor/lib/storage/settings";
import { DEFAULT_DISPLAY_SETTINGS, type DisplaySettings } from "@/tools/binary-editor/lib/types";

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

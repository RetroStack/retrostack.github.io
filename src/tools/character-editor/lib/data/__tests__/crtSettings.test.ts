import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { DEFAULT_CRT_SETTINGS, getCRTSettings, saveCRTSettings } from "@/tools/character-editor/lib/data/crtSettings";
import { CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS } from "@/tools/character-editor/lib/storage/keys";

describe("CRT settings persistence", () => {
  it("returns a copy of the defaults when nothing is saved", () => {
    const settings = getCRTSettings(createMemoryStorage());
    expect(settings).toEqual(DEFAULT_CRT_SETTINGS);
    expect(settings).not.toBe(DEFAULT_CRT_SETTINGS);
  });

  it("round-trips saved settings", () => {
    const storage = createMemoryStorage();
    const changed = { ...DEFAULT_CRT_SETTINGS, scanlines: !DEFAULT_CRT_SETTINGS.scanlines };
    saveCRTSettings(changed, storage);
    expect(getCRTSettings(storage)).toEqual(changed);
  });

  it("fills fields missing from an older saved record with the defaults", () => {
    const storage = createMemoryStorage();
    storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS, JSON.stringify({ scanlines: !DEFAULT_CRT_SETTINGS.scanlines }));
    expect(getCRTSettings(storage)).toEqual({ ...DEFAULT_CRT_SETTINGS, scanlines: !DEFAULT_CRT_SETTINGS.scanlines });
  });

  it("returns the defaults for a corrupt record", () => {
    const storage = createMemoryStorage();
    storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS, "{not json");
    expect(getCRTSettings(storage)).toEqual(DEFAULT_CRT_SETTINGS);
  });
});

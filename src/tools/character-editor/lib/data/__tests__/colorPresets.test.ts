import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import {
  COLOR_PRESETS,
  findPresetIdByColors,
  getActiveColors,
  getCustomColors,
  getPresetById,
  getSavedPresetId,
  saveCustomColors,
  saveSelectedPreset,
} from "@/tools/character-editor/lib/data/colorPresets";
import {
  CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET,
  CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS,
} from "@/tools/character-editor/lib/storage/keys";

const custom = { foreground: "#123456", background: "#654321", gridColor: "#abcdef" };

describe("colour preset persistence", () => {
  it("falls back to the classic preset when nothing is saved", () => {
    expect(getSavedPresetId(createMemoryStorage())).toBe("classic");
  });

  it("round-trips the selected preset id", () => {
    const storage = createMemoryStorage();
    saveSelectedPreset("amber", storage);
    expect(storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET)).toBe("amber");
    expect(getSavedPresetId(storage)).toBe("amber");
  });

  it("round-trips custom colours and defaults when they are absent or corrupt", () => {
    const storage = createMemoryStorage();
    expect(getCustomColors(storage)).toEqual({ foreground: "#ffffff", background: "#000000", gridColor: "#4a4a4a" });

    saveCustomColors(custom, storage);
    expect(getCustomColors(storage)).toEqual(custom);

    storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS, "{not json");
    expect(getCustomColors(storage)).toEqual({ foreground: "#ffffff", background: "#000000", gridColor: "#4a4a4a" });
  });
});

describe("getActiveColors", () => {
  it("returns the saved preset's colours", () => {
    const storage = createMemoryStorage();
    saveSelectedPreset("amber", storage);
    const amber = getPresetById("amber")!;
    expect(getActiveColors(storage)).toEqual({
      foreground: amber.foreground,
      background: amber.background,
      gridColor: amber.gridColor,
    });
  });

  it("returns the custom colours when the custom preset is selected", () => {
    const storage = createMemoryStorage();
    saveSelectedPreset("custom", storage);
    saveCustomColors(custom, storage);
    expect(getActiveColors(storage)).toEqual(custom);
  });

  it("falls back to classic for an unknown preset id", () => {
    const storage = createMemoryStorage();
    saveSelectedPreset("no-such-preset", storage);
    const classic = getPresetById("classic")!;
    expect(getActiveColors(storage)).toEqual({
      foreground: classic.foreground,
      background: classic.background,
      gridColor: classic.gridColor,
    });
  });
});

describe("findPresetIdByColors", () => {
  it("matches a preset's foreground and background regardless of case", () => {
    const green = COLOR_PRESETS.find((preset) => preset.id === "green")!;
    expect(
      findPresetIdByColors({
        foreground: green.foreground.toUpperCase(),
        background: green.background.toUpperCase(),
        gridColor: "#000000",
      }),
    ).toBe("green");
  });

  it("reports custom when no preset matches", () => {
    expect(findPresetIdByColors(custom)).toBe("custom");
  });
});

/**
 * The persisted key strings are a compatibility contract with every browser
 * that already holds data under them. Pin them so a refactor of how the keys
 * are built can never change what is written to localStorage.
 */

import {
  CHARACTER_EDITOR_STORAGE_KEY_FALLBACK,
  CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
  CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET,
  CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS,
  CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
  CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS,
  CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
} from "../keys";

describe("character editor storage keys", () => {
  it("persist under the exact strings existing browsers already hold", () => {
    expect(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK).toBe("retrostack-character-editor-sets");
    expect(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE).toBe("retrostack-character-editor-autosave");
    expect(CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET).toBe("retrostack-character-editor-color-preset");
    expect(CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS).toBe("retrostack-character-editor-custom-colors");
    expect(CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING).toBe("retrostack-character-editor-onboarding");
    expect(CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD).toBe("retrostack-character-editor-sort-field");
    expect(CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION).toBe("retrostack-character-editor-sort-direction");
    expect(CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE).toBe("retrostack-character-editor-page-size");
    expect(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS).toBe("retrostack-character-editor-crt-settings");
    expect(CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY).toBe("retrostack-character-editor-tips-overlay");
  });
});

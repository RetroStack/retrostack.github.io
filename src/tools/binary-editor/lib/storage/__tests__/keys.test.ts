/**
 * The persisted key strings are a compatibility contract with every browser
 * that already holds data under them. Pin them so a refactor of how the keys
 * are built can never change what is written to localStorage.
 */

import {
  BINARY_EDITOR_STORAGE_KEY_AUTOSAVE,
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  BINARY_EDITOR_STORAGE_KEY_BOOKMARKS,
  BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY,
  BINARY_EDITOR_STORAGE_KEY_TEMPLATES,
  BINARY_EDITOR_STORAGE_KEY_PREFERENCES,
  BINARY_EDITOR_STORAGE_KEY_ONBOARDING,
  BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
  ALL_BINARY_EDITOR_STORAGE_KEYS,
} from "../keys";

describe("binary editor storage keys", () => {
  it("persist under the exact strings existing browsers already hold", () => {
    expect(BINARY_EDITOR_STORAGE_KEY_AUTOSAVE).toBe("retrostack-binary-editor-autosave");
    expect(BINARY_EDITOR_STORAGE_KEY_DISPLAY).toBe("retrostack-binary-editor-display");
    expect(BINARY_EDITOR_STORAGE_KEY_RECENT).toBe("retrostack-binary-editor-recent");
    expect(BINARY_EDITOR_STORAGE_KEY_BOOKMARKS).toBe("retrostack-binary-editor-bookmarks");
    expect(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY).toBe("retrostack-binary-editor-search-history");
    expect(BINARY_EDITOR_STORAGE_KEY_TEMPLATES).toBe("retrostack-binary-editor-templates");
    expect(BINARY_EDITOR_STORAGE_KEY_PREFERENCES).toBe("retrostack-binary-editor-preferences");
    expect(BINARY_EDITOR_STORAGE_KEY_ONBOARDING).toBe("retrostack-binary-editor-onboarding");
    expect(BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY).toBe("retrostack-binary-editor-tips-overlay");
  });

  it("lists every localStorage key exactly once for bulk clearing", () => {
    expect(new Set(ALL_BINARY_EDITOR_STORAGE_KEYS).size).toBe(ALL_BINARY_EDITOR_STORAGE_KEYS.length);
    expect(ALL_BINARY_EDITOR_STORAGE_KEYS).toHaveLength(12);
    for (const key of ALL_BINARY_EDITOR_STORAGE_KEYS) {
      expect(key).toMatch(/^retrostack-binary-editor-/);
    }
  });
});

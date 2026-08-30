/**
 * Tests for storage key generator utilities
 */

import {
  createCommonStorageKeys,
  createStorageKey,
  createEntityStorageKey,
  createCommonStoreNames,
  CHARACTER_EDITOR_STORES,
  BINARY_EDITOR_STORES,
  CHIPTUNE_STORES,
  ALL_STORE_NAMES,
  SHARED_DB_CONFIG,
  type CommonStorageKeys,
  type CommonStoreNames,
} from "../keyGenerator";

describe("createCommonStorageKeys", () => {
  describe("returns all expected keys", () => {
    it("returns object with all common storage keys", () => {
      const keys = createCommonStorageKeys("test-tool");

      expect(keys).toHaveProperty("autosave");
      expect(keys).toHaveProperty("onboarding");
      expect(keys).toHaveProperty("tipsOverlay");
      expect(keys).toHaveProperty("sortField");
      expect(keys).toHaveProperty("sortDirection");
      expect(keys).toHaveProperty("pageSize");
      expect(keys).toHaveProperty("viewMode");
    });

    it("returns exactly 7 keys", () => {
      const keys = createCommonStorageKeys("test-tool");
      expect(Object.keys(keys)).toHaveLength(7);
    });
  });

  describe("uses correct prefix format", () => {
    it("uses retrostack-{tool}-{key} format", () => {
      const keys = createCommonStorageKeys("character-editor");

      expect(keys.autosave).toBe("retrostack-character-editor-autosave");
      expect(keys.onboarding).toBe("retrostack-character-editor-onboarding");
      expect(keys.tipsOverlay).toBe("retrostack-character-editor-tips-overlay");
      expect(keys.sortField).toBe("retrostack-character-editor-sort-field");
      expect(keys.sortDirection).toBe("retrostack-character-editor-sort-direction");
      expect(keys.pageSize).toBe("retrostack-character-editor-page-size");
      expect(keys.viewMode).toBe("retrostack-character-editor-view-mode");
    });

    it("all keys start with retrostack prefix", () => {
      const keys = createCommonStorageKeys("my-tool");

      Object.values(keys).forEach((key) => {
        expect(key).toMatch(/^retrostack-/);
      });
    });

    it("all keys contain the tool name", () => {
      const toolName = "custom-tool-name";
      const keys = createCommonStorageKeys(toolName);

      Object.values(keys).forEach((key) => {
        expect(key).toContain(toolName);
      });
    });
  });

  describe("works for different tool names", () => {
    it("works for character-editor", () => {
      const keys = createCommonStorageKeys("character-editor");
      expect(keys.autosave).toBe("retrostack-character-editor-autosave");
    });

    it("works for binary-editor", () => {
      const keys = createCommonStorageKeys("binary-editor");
      expect(keys.autosave).toBe("retrostack-binary-editor-autosave");
    });

    it("works for single-word tool name", () => {
      const keys = createCommonStorageKeys("editor");
      expect(keys.autosave).toBe("retrostack-editor-autosave");
    });

    it("works for multi-hyphenated tool name", () => {
      const keys = createCommonStorageKeys("my-custom-tool-name");
      expect(keys.autosave).toBe("retrostack-my-custom-tool-name-autosave");
    });

    it("works for empty tool name", () => {
      const keys = createCommonStorageKeys("");
      expect(keys.autosave).toBe("retrostack--autosave");
    });
  });
});

describe("createStorageKey", () => {
  describe("creates key with correct format", () => {
    it("creates key with retrostack-{tool}-{key} format", () => {
      const key = createStorageKey("character-editor", "color-preset");
      expect(key).toBe("retrostack-character-editor-color-preset");
    });

    it("creates key for binary-editor", () => {
      const key = createStorageKey("binary-editor", "display");
      expect(key).toBe("retrostack-binary-editor-display");
    });

    it("key starts with retrostack prefix", () => {
      const key = createStorageKey("tool", "setting");
      expect(key).toMatch(/^retrostack-/);
    });
  });

  describe("handles various key names", () => {
    it("handles single-word key name", () => {
      const key = createStorageKey("editor", "settings");
      expect(key).toBe("retrostack-editor-settings");
    });

    it("handles hyphenated key name", () => {
      const key = createStorageKey("editor", "user-preferences");
      expect(key).toBe("retrostack-editor-user-preferences");
    });

    it("handles multi-hyphenated key name", () => {
      const key = createStorageKey("editor", "user-color-theme-preset");
      expect(key).toBe("retrostack-editor-user-color-theme-preset");
    });

    it("handles empty key name", () => {
      const key = createStorageKey("editor", "");
      expect(key).toBe("retrostack-editor-");
    });

    it("handles empty tool name", () => {
      const key = createStorageKey("", "setting");
      expect(key).toBe("retrostack--setting");
    });

    it("handles both empty parameters", () => {
      const key = createStorageKey("", "");
      expect(key).toBe("retrostack--");
    });
  });
});

describe("createEntityStorageKey", () => {
  describe("creates key with entity ID", () => {
    it("creates key with retrostack-{tool}-{entity}-{key} format", () => {
      const key = createEntityStorageKey("binary-editor", "doc-123", "bookmarks");
      expect(key).toBe("retrostack-binary-editor-doc-123-bookmarks");
    });

    it("creates key for character-editor", () => {
      const key = createEntityStorageKey("character-editor", "set-456", "metadata");
      expect(key).toBe("retrostack-character-editor-set-456-metadata");
    });
  });

  describe("correct format with various inputs", () => {
    it("handles UUID-style entity ID", () => {
      const key = createEntityStorageKey(
        "editor",
        "550e8400-e29b-41d4-a716-446655440000",
        "state"
      );
      expect(key).toBe("retrostack-editor-550e8400-e29b-41d4-a716-446655440000-state");
    });

    it("handles numeric entity ID", () => {
      const key = createEntityStorageKey("editor", "123", "settings");
      expect(key).toBe("retrostack-editor-123-settings");
    });

    it("handles hyphenated entity ID", () => {
      const key = createEntityStorageKey("editor", "my-document-id", "history");
      expect(key).toBe("retrostack-editor-my-document-id-history");
    });

    it("handles empty entity ID", () => {
      const key = createEntityStorageKey("editor", "", "setting");
      expect(key).toBe("retrostack-editor--setting");
    });

    it("handles empty key name", () => {
      const key = createEntityStorageKey("editor", "entity", "");
      expect(key).toBe("retrostack-editor-entity-");
    });

    it("handles all empty parameters", () => {
      const key = createEntityStorageKey("", "", "");
      expect(key).toBe("retrostack---");
    });
  });
});

describe("createCommonStoreNames", () => {
  describe("returns main, snapshots, autosave stores", () => {
    it("returns object with all store names", () => {
      const stores = createCommonStoreNames("test-tool");

      expect(stores).toHaveProperty("main");
      expect(stores).toHaveProperty("snapshots");
      expect(stores).toHaveProperty("autosave");
    });

    it("returns exactly 3 store names", () => {
      const stores = createCommonStoreNames("test-tool");
      expect(Object.keys(stores)).toHaveLength(3);
    });
  });

  describe("uses default suffix", () => {
    it('uses "sets" as default suffix for main store', () => {
      const stores = createCommonStoreNames("character-editor");

      expect(stores.main).toBe("character-editor-sets");
      expect(stores.snapshots).toBe("character-editor-snapshots");
      expect(stores.autosave).toBe("character-editor-autosave");
    });

    it("applies default suffix when not specified", () => {
      const stores = createCommonStoreNames("my-tool");
      expect(stores.main).toBe("my-tool-sets");
    });
  });

  describe("uses custom suffix", () => {
    it('uses "documents" suffix', () => {
      const stores = createCommonStoreNames("binary-editor", "documents");

      expect(stores.main).toBe("binary-editor-documents");
      expect(stores.snapshots).toBe("binary-editor-snapshots");
      expect(stores.autosave).toBe("binary-editor-autosave");
    });

    it('uses "files" suffix', () => {
      const stores = createCommonStoreNames("file-manager", "files");
      expect(stores.main).toBe("file-manager-files");
    });

    it("uses empty suffix", () => {
      const stores = createCommonStoreNames("tool", "");
      expect(stores.main).toBe("tool-");
    });

    it("snapshots and autosave are not affected by suffix", () => {
      const storesDefault = createCommonStoreNames("tool");
      const storesCustom = createCommonStoreNames("tool", "custom");

      expect(storesDefault.snapshots).toBe(storesCustom.snapshots);
      expect(storesDefault.autosave).toBe(storesCustom.autosave);
    });
  });

  describe("handles various tool names", () => {
    it("handles single-word tool name", () => {
      const stores = createCommonStoreNames("editor");
      expect(stores.main).toBe("editor-sets");
    });

    it("handles multi-hyphenated tool name", () => {
      const stores = createCommonStoreNames("my-custom-tool");
      expect(stores.main).toBe("my-custom-tool-sets");
    });

    it("handles empty tool name", () => {
      const stores = createCommonStoreNames("");
      expect(stores.main).toBe("-sets");
      expect(stores.snapshots).toBe("-snapshots");
      expect(stores.autosave).toBe("-autosave");
    });
  });
});

describe("CHARACTER_EDITOR_STORES", () => {
  it("has correct main store name", () => {
    expect(CHARACTER_EDITOR_STORES.main).toBe("character-editor-sets");
  });

  it("has correct snapshots store name", () => {
    expect(CHARACTER_EDITOR_STORES.snapshots).toBe("character-editor-snapshots");
  });

  it("has correct autosave store name", () => {
    expect(CHARACTER_EDITOR_STORES.autosave).toBe("character-editor-autosave");
  });

  it("matches createCommonStoreNames output", () => {
    const expected = createCommonStoreNames("character-editor", "sets");

    expect(CHARACTER_EDITOR_STORES.main).toBe(expected.main);
    expect(CHARACTER_EDITOR_STORES.snapshots).toBe(expected.snapshots);
    expect(CHARACTER_EDITOR_STORES.autosave).toBe(expected.autosave);
  });
});

describe("BINARY_EDITOR_STORES", () => {
  it("has correct main store name", () => {
    expect(BINARY_EDITOR_STORES.main).toBe("binary-editor-documents");
  });

  it("has correct snapshots store name", () => {
    expect(BINARY_EDITOR_STORES.snapshots).toBe("binary-editor-snapshots");
  });

  it("has correct autosave store name", () => {
    expect(BINARY_EDITOR_STORES.autosave).toBe("binary-editor-autosave");
  });

  it("matches createCommonStoreNames output with documents suffix", () => {
    const expected = createCommonStoreNames("binary-editor", "documents");

    expect(BINARY_EDITOR_STORES.main).toBe(expected.main);
    expect(BINARY_EDITOR_STORES.snapshots).toBe(expected.snapshots);
    expect(BINARY_EDITOR_STORES.autosave).toBe(expected.autosave);
  });
});

describe("ALL_STORE_NAMES", () => {
  it("contains the character editor stores that exist in the database", () => {
    expect(ALL_STORE_NAMES).toContain(CHARACTER_EDITOR_STORES.main);
    expect(ALL_STORE_NAMES).toContain(CHARACTER_EDITOR_STORES.snapshots);
  });

  it("omits the autosave stores that do not exist", () => {
    // No upgrade handler creates these and nothing reads or writes them - the
    // character editor and Chiptune Studio both keep autosave in localStorage.
    // Listing one here implies a store that was never there, which is a trap
    // for any consumer that iterates this list to open a transaction.
    expect(ALL_STORE_NAMES).not.toContain(CHARACTER_EDITOR_STORES.autosave);
    expect(ALL_STORE_NAMES).not.toContain(CHIPTUNE_STORES.autosave);
  });

  it("contains the Chiptune Studio stores", () => {
    expect(ALL_STORE_NAMES).toContain(CHIPTUNE_STORES.main);
    expect(ALL_STORE_NAMES).toContain(CHIPTUNE_STORES.snapshots);
  });

  it("contains all binary editor stores", () => {
    expect(ALL_STORE_NAMES).toContain(BINARY_EDITOR_STORES.main);
    expect(ALL_STORE_NAMES).toContain(BINARY_EDITOR_STORES.snapshots);
    expect(ALL_STORE_NAMES).toContain(BINARY_EDITOR_STORES.autosave);
  });

  it("lists every store and nothing more", () => {
    expect(ALL_STORE_NAMES).toHaveLength(10);
  });

  it("is a readonly array", () => {
    // TypeScript const assertion makes it readonly
    // At runtime, we can verify the values are present
    const storeNames: readonly string[] = ALL_STORE_NAMES;
    expect(storeNames).toEqual([
      "character-editor-sets",
      "character-editor-snapshots",
      "binary-editor-documents",
      "binary-editor-snapshots",
      "binary-editor-autosave",
      "chiptune-songs",
      "chiptune-snapshots",
      "vfs-nodes",
      "vfs-content",
      "vfs-meta",
    ]);
  });

  it("has no duplicate entries", () => {
    const uniqueNames = new Set(ALL_STORE_NAMES);
    expect(uniqueNames.size).toBe(ALL_STORE_NAMES.length);
  });
});

describe("SHARED_DB_CONFIG", () => {
  it("has database name", () => {
    expect(SHARED_DB_CONFIG).toHaveProperty("name");
    expect(typeof SHARED_DB_CONFIG.name).toBe("string");
  });

  it("has database version", () => {
    expect(SHARED_DB_CONFIG).toHaveProperty("version");
    expect(typeof SHARED_DB_CONFIG.version).toBe("number");
  });

  it('has correct database name "retrostack-web"', () => {
    expect(SHARED_DB_CONFIG.name).toBe("retrostack-web");
  });

  it("has version as positive integer", () => {
    expect(SHARED_DB_CONFIG.version).toBeGreaterThan(0);
    expect(Number.isInteger(SHARED_DB_CONFIG.version)).toBe(true);
  });

  it("is pinned to the current schema version", () => {
    // A tripwire, not a tautology: changing the schema without bumping this
    // leaves existing databases un-upgraded, and bumping it without meaning to
    // forces an upgrade on every user. Either way this test should be updated
    // deliberately, in the same commit as the schema change.
    expect(SHARED_DB_CONFIG.version).toBe(16);
  });

  it("is a readonly object", () => {
    // TypeScript const assertion makes it readonly
    // At runtime, verify structure
    expect(Object.keys(SHARED_DB_CONFIG)).toEqual(["name", "version"]);
  });
});

describe("type exports", () => {
  it("CommonStorageKeys type has correct shape", () => {
    const keys: CommonStorageKeys = {
      autosave: "test-autosave",
      onboarding: "test-onboarding",
      tipsOverlay: "test-tips-overlay",
      sortField: "test-sort-field",
      sortDirection: "test-sort-direction",
      pageSize: "test-page-size",
      viewMode: "test-view-mode",
    };

    expect(keys.autosave).toBe("test-autosave");
    expect(Object.keys(keys)).toHaveLength(7);
  });

  it("CommonStoreNames type has correct shape", () => {
    const stores: CommonStoreNames = {
      main: "test-main",
      snapshots: "test-snapshots",
      autosave: "test-autosave",
    };

    expect(stores.main).toBe("test-main");
    expect(Object.keys(stores)).toHaveLength(3);
  });
});

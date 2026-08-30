import {
  VFS_JOURNAL_MAX_ENTRY_BYTES,
  VFS_JOURNAL_MAX_TOTAL_BYTES,
  VFS_STORAGE_KEY_JOURNAL,
  VFS_STORAGE_KEY_JOURNAL_SEQ,
  VFS_STORAGE_KEY_SEEDED,
  vfsLastFolderKey,
} from "../keys";

describe("storage keys", () => {
  it("follows the site-wide retrostack-<area>-<name> convention", () => {
    expect(VFS_STORAGE_KEY_JOURNAL).toBe("retrostack-vfs-journal");
    expect(VFS_STORAGE_KEY_JOURNAL_SEQ).toBe("retrostack-vfs-journal-seq");
    expect(VFS_STORAGE_KEY_SEEDED).toBe("retrostack-vfs-seeded");
  });

  it("keeps the journal and its sequence counter under distinct keys", () => {
    // They are written together on every save; one overwriting the other would
    // lose the ordering the replay depends on.
    expect(VFS_STORAGE_KEY_JOURNAL).not.toBe(VFS_STORAGE_KEY_JOURNAL_SEQ);
  });
});

describe("vfsLastFolderKey", () => {
  it("gives each tool its own remembered folder", () => {
    expect(vfsLastFolderKey("character-editor")).toBe(
      "retrostack-vfs-last-folder-character-editor",
    );
    expect(vfsLastFolderKey("chiptune")).not.toBe(vfsLastFolderKey("character-editor"));
  });

  it("does not collide with the filesystem's own keys", () => {
    const own = new Set([
      VFS_STORAGE_KEY_JOURNAL,
      VFS_STORAGE_KEY_JOURNAL_SEQ,
      VFS_STORAGE_KEY_SEEDED,
    ]);
    for (const tool of ["character-editor", "binary-editor", "chiptune", "ide", "gal", "logic"]) {
      expect(own.has(vfsLastFolderKey(tool))).toBe(false);
    }
  });
});

describe("journal limits", () => {
  it("keeps a single entry well inside the localStorage budget", () => {
    // localStorage is roughly 5 MB of strings and binary payloads carry a
    // base64 overhead, so one entry must not be able to fill it alone.
    expect(VFS_JOURNAL_MAX_ENTRY_BYTES).toBeLessThan(VFS_JOURNAL_MAX_TOTAL_BYTES);
    expect(VFS_JOURNAL_MAX_TOTAL_BYTES).toBeLessThan(5 * 1024 * 1024);
  });

  it("leaves room for several pending writes rather than one", () => {
    expect(VFS_JOURNAL_MAX_TOTAL_BYTES / VFS_JOURNAL_MAX_ENTRY_BYTES).toBeGreaterThanOrEqual(4);
  });
});

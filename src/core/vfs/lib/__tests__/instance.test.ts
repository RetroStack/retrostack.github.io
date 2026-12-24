import { IDBFactory } from "fake-indexeddb";

describe("the shared filesystem instance", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    jest.resetModules();
  });

  async function load() {
    return import("@/core/vfs/lib/instance");
  }

  it("opens, reconciles and seeds in one call", async () => {
    const { getFileSystem } = await load();

    const fs = await getFileSystem();

    expect(fs.stat("/Songs")?.kind).toBe("folder");
  });

  it("hands every caller the same instance", async () => {
    const { getFileSystem } = await load();

    const [first, second] = await Promise.all([getFileSystem(), getFileSystem()]);

    expect(first).toBe(second);
  });

  it("does not seed twice when two callers open at once", async () => {
    // Two tools mounting together must not each build an index and each seed.
    const { getFileSystem } = await load();

    const [first] = await Promise.all([getFileSystem(), getFileSystem(), getFileSystem()]);

    expect(first.list("/").total).toBe(first.list("/", { kinds: ["folder"] }).total);
    expect(new Set(first.list("/").nodes.map((node) => node.name)).size).toBe(
      first.list("/").total,
    );
  });

  it("reports nothing open before the first call", async () => {
    const { getOpenFileSystem } = await load();
    expect(getOpenFileSystem()).toBeNull();
  });

  it("exposes the instance synchronously once it is open", async () => {
    const { getFileSystem, getOpenFileSystem } = await load();

    const fs = await getFileSystem();

    expect(getOpenFileSystem()).toBe(fs);
  });

  it("can be replaced, which is what the corruption reset needs", async () => {
    const { getFileSystem, setFileSystem, createMemoryFileSystem } = await load();
    await getFileSystem();

    const replacement = await createMemoryFileSystem();
    setFileSystem(replacement);

    expect(await getFileSystem()).toBe(replacement);
  });

  it("opens afresh after being cleared", async () => {
    const { getFileSystem, setFileSystem, getOpenFileSystem } = await load();
    const first = await getFileSystem();

    setFileSystem(null);

    expect(getOpenFileSystem()).toBeNull();
    expect(await getFileSystem()).not.toBe(first);
  });

  it("does not cache a failed open, so a later attempt can still succeed", async () => {
    // A closed private-mode window or another tab holding an upgrade is
    // temporary; caching the rejection would make the failure permanent.
    const { getFileSystem } = await load();
    const database = await import("@/core/lib/storage/database");
    const open = jest
      .spyOn(database, "openSharedDatabase")
      .mockResolvedValueOnce({ db: null, success: false, reason: "failed", error: "blocked" });

    await expect(getFileSystem()).rejects.toThrow();
    open.mockRestore();

    await expect(getFileSystem()).resolves.toBeDefined();
  });
});

describe("resetFileSystem", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    jest.resetModules();
  });

  it("empties the file store and the write journal, leaves other tools' stores, and opens afresh", async () => {
    const { getFileSystem, getOpenFileSystem, resetFileSystem } = await import("@/core/vfs/lib/instance");
    const { VFS_STORAGE_KEY_JOURNAL } = await import("@/core/vfs/lib/keys");
    const database = await import("@/core/lib/storage/database");
    const { sharedDatabaseCorruption } = await import("@/core/lib/storage/corruption");
    const fs = await getFileSystem();
    await fs.writeFile("/Songs/mine.bin", { encoding: "bytes", data: new Uint8Array([1, 2, 3]) });
    expect(fs.stat("/Songs/mine.bin")?.kind).toBe("file");
    const { db } = await database.openSharedDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(["binary-editor-documents"], "readwrite");
      tx.objectStore("binary-editor-documents").put({ id: "rom-1" });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    // A write that never landed: replayed into the emptied store, it would
    // bring a file back under a folder that no longer exists.
    // Every tab's journal goes, and the one key earlier releases shared.
    const leftBehind = JSON.stringify([{ kind: "delete", seq: 1, id: "gone", ids: ["gone"] }]);
    localStorage.setItem(VFS_STORAGE_KEY_JOURNAL, leftBehind);
    localStorage.setItem(`${VFS_STORAGE_KEY_JOURNAL}:another-tab`, leftBehind);
    sharedDatabaseCorruption.setCorrupted("Internal error", "files");
    const reload = jest.fn();

    await resetFileSystem(reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(getOpenFileSystem()).toBeNull();
    expect(Object.keys(localStorage).filter((key) => key.startsWith(VFS_STORAGE_KEY_JOURNAL))).toEqual([
      // The counter is not a journal, and nothing is lost by keeping it.
      `${VFS_STORAGE_KEY_JOURNAL}-seq`,
    ]);
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(false);

    const reopened = await getFileSystem();
    expect(reopened).not.toBe(fs);
    expect(reopened.stat("/Songs/mine.bin")).toBeNull();
    // The folders every tool expects are seeded again on that open.
    expect(reopened.stat("/Songs")?.kind).toBe("folder");
    const kept = await new Promise<number>((resolve, reject) => {
      const request = db!.transaction(["binary-editor-documents"], "readonly").objectStore("binary-editor-documents").count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(kept).toBe(1);
    database.closeSharedDatabase();
  });
});

describe("createMemoryFileSystem", () => {
  it("gives an opened filesystem with no seeded folders", async () => {
    jest.resetModules();
    const { createMemoryFileSystem } = await import("@/core/vfs/lib/instance");

    const fs = await createMemoryFileSystem();

    expect(fs.stat("/")?.kind).toBe("folder");
    expect(fs.list("/").total).toBe(0);
  });

  // Its journal was the browser's localStorage, so some twenty suites built
  // their file system by hand to keep their writes out of it.
  it("keeps its write journal in memory, so a test leaves nothing in localStorage", async () => {
    localStorage.clear();
    const { createMemoryFileSystem } = await import("@/core/vfs/lib/instance");
    const fs = await createMemoryFileSystem();

    await fs.ensureFolder("/Songs");
    await fs.writeFile("/Songs/intro.txt", { encoding: "text", data: "four bars" });

    expect(Object.keys(localStorage)).toEqual([]);
    expect(fs.stat("/Songs/intro.txt")?.kind).toBe("file");
  });

  it("takes a clock, a journal and a backend where a test has its own", async () => {
    const { createMemoryFileSystem } = await import("@/core/vfs/lib/instance");
    const { MemoryBackend } = await import("@/core/vfs/lib/MemoryBackend");
    const backend = new MemoryBackend();
    let clock = 1_000;

    const fs = await createMemoryFileSystem({ backend, now: () => (clock += 1) });
    await fs.writeFile("/note.txt", { encoding: "text", data: "one" });

    expect(fs.stat("/note.txt")?.updatedAt).toBeGreaterThan(1_000);
    expect(fs.stat("/note.txt")?.updatedAt).toBeLessThanOrEqual(clock);
    // A second file system over the same backend finds what the first wrote.
    const again = await createMemoryFileSystem({ backend });
    expect(again.stat("/note.txt")?.kind).toBe("file");
  });
});

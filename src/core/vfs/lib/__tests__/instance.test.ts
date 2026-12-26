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

/*
 * A browser that offers no IndexedDB at all - a private window in some, a
 * frame denied storage - had no file store: every open threw UNAVAILABLE, and
 * the character library, the importers and Files showed an error and nothing
 * else. It now gets a store held in memory, which says of itself that it does
 * not last, so a page can say so too.
 */
describe("the shared filesystem instance without IndexedDB", () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");

  beforeEach(() => {
    // As a browser without it presents itself: the global is there and holds nothing.
    Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true, writable: true });
    localStorage.clear();
    jest.resetModules();
  });
  afterEach(() => {
    if (real) Object.defineProperty(globalThis, "indexedDB", real);
  });

  const load = () => import("@/core/vfs/lib/instance");

  it("opens a store for the visit, seeded as the lasting one is, and says it does not last", async () => {
    // The lasting store's marker, from a visit when the database was there: this store is new all the same.
    localStorage.setItem("retrostack-vfs-seeded", "true");
    const { getFileSystem } = await load();

    const fs = await getFileSystem();

    expect(fs.persistent).toBe(false);
    expect(fs.stat("/Songs")?.kind).toBe("folder");
  });

  it("keeps what is written for as long as the page is open, for every caller", async () => {
    const { getFileSystem } = await load();
    const fs = await getFileSystem();

    await fs.writeFile("/Songs/tune.txt", { encoding: "text", data: "la" });

    expect(await getFileSystem()).toBe(fs);
    expect(await (await getFileSystem()).readFile("/Songs/tune.txt")).toMatchObject({ payload: { encoding: "text", data: "la" } });
  });

  // The write journal is what brings an unfinished write back on the next visit. Left in localStorage, a
  // write made here would be replayed into the next visit's empty store: one file back from a session that is gone.
  it("leaves nothing in localStorage, so a later visit starts with nothing from this one", async () => {
    const { getFileSystem } = await load();
    const fs = await getFileSystem();

    fs.writeFileSync("/Songs/tune.txt", { encoding: "text", data: "la" });
    await fs.flush();

    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("is the lasting store wherever IndexedDB is there", async () => {
    globalThis.indexedDB = new IDBFactory();
    const { getFileSystem } = await load();

    expect((await getFileSystem()).persistent).toBe(true);
  });

  // A store that is there and cannot be opened - another tab holds an upgrade - is not a browser without one.
  // Falling back would show the user an empty library while their files sit unread.
  it("does not fall back when the store is there and fails to open", async () => {
    globalThis.indexedDB = new IDBFactory();
    const { getFileSystem } = await load();
    const { IndexedDbBackend } = await import("@/core/vfs/lib/IndexedDbBackend");
    const { VfsError } = await import("@/core/vfs/lib/errors");
    jest.spyOn(IndexedDbBackend.prototype, "load").mockRejectedValueOnce(new VfsError("BLOCKED", "Another tab is upgrading the store."));

    await expect(getFileSystem()).rejects.toMatchObject({ code: "BLOCKED" });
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

  // A test's store stands in for the lasting one, so a page under test says nothing of storage unless asked to.
  it("says it lasts, unless the test is of a store that does not", async () => {
    const { createMemoryFileSystem } = await import("@/core/vfs/lib/instance");

    expect((await createMemoryFileSystem()).persistent).toBe(true);
    expect((await createMemoryFileSystem({ persistent: false })).persistent).toBe(false);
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

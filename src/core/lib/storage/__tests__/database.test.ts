/**
 * Tests for the shared database opener.
 *
 * These are the first tests in the repository to exercise a real IndexedDB
 * code path - they run against fake-indexeddb, installed globally in
 * jest.setup.ts.
 */

import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

/**
 * The stores the upgrade handler declares. Spelled out rather than imported so
 * the test states the expected schema independently of the code producing it.
 */
const DECLARED_STORES = [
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
];

// Every test gets a clean origin. Done here rather than inside freshModule so
// a test can seed a database first and then load the module against it.
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

/**
 * Reload the module under test. dbInstance and dbInitPromise are module level,
 * so a stale import would carry a connection over from the previous test.
 */
async function freshModule() {
  jest.resetModules();
  return import("@/core/lib/storage/database");
}

/** Open a raw connection at a given version, bypassing openSharedDatabase. */
function openRaw(version: number, onUpgrade?: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

describe("openSharedDatabase", () => {
  it("creates every store the application declares", async () => {
    const { openSharedDatabase } = await freshModule();

    const { db, success } = await openSharedDatabase();

    expect(success).toBe(true);
    expect(db).not.toBeNull();
    for (const store of DECLARED_STORES) {
      expect(db!.objectStoreNames.contains(store)).toBe(true);
    }
  });

  it("repairs a database stranded with only the character editor's stores", async () => {
    // Exactly what the character editor's former private upgrade handler left
    // behind when it won the race to create the database: the schema at the
    // then-current version, with the binary editor's stores missing and no
    // upgrade left that would ever create them.
    const stranded = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("character-editor-sets", { keyPath: "metadata.id" });
      db.createObjectStore("character-editor-snapshots", { keyPath: "id" });
    });
    expect(stranded.objectStoreNames.contains("binary-editor-documents")).toBe(false);
    stranded.close();

    const { openSharedDatabase } = await freshModule();
    const { db, success } = await openSharedDatabase();

    expect(success).toBe(true);
    for (const store of DECLARED_STORES) {
      expect(db!.objectStoreNames.contains(store)).toBe(true);
    }
  });

  it("preserves existing records while repairing a stranded database", async () => {
    const stranded = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("character-editor-sets", { keyPath: "metadata.id" });
      db.createObjectStore("character-editor-snapshots", { keyPath: "id" });
    });
    await new Promise<void>((resolve, reject) => {
      const tx = stranded.transaction(["character-editor-sets"], "readwrite");
      tx.objectStore("character-editor-sets").put({
        metadata: { id: "keep-me", name: "Existing set", origin: "created" },
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    stranded.close();

    const { openSharedDatabase } = await freshModule();
    const { db } = await openSharedDatabase();

    const survived = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db!.transaction(["character-editor-sets"], "readonly");
      const request = tx.objectStore("character-editor-sets").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(survived).toHaveLength(1);
  });

  it("returns the same cached connection on repeated calls", async () => {
    const { openSharedDatabase } = await freshModule();

    const first = await openSharedDatabase();
    const second = await openSharedDatabase();

    expect(second.db).toBe(first.db);
  });

  it("resolves with an error when an upgrade is blocked, rather than hanging", async () => {
    const { openSharedDatabase } = await freshModule();

    // A connection on an older version that refuses to yield. This is what a
    // second tab running the previous build looks like.
    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });
    // Deliberately no onversionchange handler: the connection never closes.

    const result = await Promise.race([
      openSharedDatabase(),
      new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 1000)),
    ]);

    expect(result).not.toBe("timeout");
    const opened = result as Awaited<ReturnType<typeof openSharedDatabase>>;
    expect(opened.success).toBe(false);
    expect(opened.db).toBeNull();
    expect(opened.error).toMatch(/another tab/i);

    blocker.close();
  });

  it("allows a later call to succeed once the blocking connection closes", async () => {
    const { openSharedDatabase } = await freshModule();

    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });

    const blocked = await openSharedDatabase();
    expect(blocked.success).toBe(false);

    blocker.close();
    // The blocked request is still alive and finishes on its own now that
    // nothing holds the old version; a call after that gets its connection.
    // Asked until it does: the upgrade takes as long as the machine lets it,
    // and a fixed pause here failed under a loaded test run.
    let retried = await openSharedDatabase();
    for (let waited = 0; !retried.success && waited < 5000; waited += 20) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      retried = await openSharedDatabase();
    }
    expect(retried.success).toBe(true);
    expect(retried.db).not.toBeNull();
  });
});

describe("isIndexedDBAvailable", () => {
  it("reports availability without creating a probe database", async () => {
    const { isIndexedDBAvailable } = await freshModule();

    expect(isIndexedDBAvailable()).toBe(true);

    // The previous implementation called indexedDB.open("__test__") and never
    // deleted it, leaving a stray database in the user's origin storage.
    const names = await indexedDB.databases();
    expect(names.map((entry) => entry.name)).not.toContain("__test__");
  });
});

describe("writes resolve on transaction commit", () => {
  it("does not resolve a save before the transaction commits", async () => {
    const { openSharedDatabase } = await freshModule();
    const { db } = await openSharedDatabase();

    const order: string[] = [];

    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(["character-editor-sets"], "readwrite");
      const request = tx.objectStore("character-editor-sets").put({
        metadata: { id: "ordering", name: "x" },
      });

      // Request success fires first and the transaction can still abort after
      // it, which is why resolving on the request reported saves that had not
      // actually landed.
      request.onsuccess = () => order.push("request");
      tx.oncomplete = () => {
        order.push("commit");
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    });

    expect(order).toEqual(["request", "commit"]);
  });
});

/** A previous-version connection that never yields (no onversionchange). */
async function holdPreviousVersion(): Promise<IDBDatabase> {
  return openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
    db.createObjectStore("placeholder", { keyPath: "id" });
  });
}

describe("open failures", () => {
  // The opener reports blocked and failed opens on the console; keep the
  // expected ones out of the test output.
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reports a synchronous open failure instead of caching a rejection", async () => {
    const { openSharedDatabase } = await freshModule();
    const open = jest.spyOn(indexedDB, "open").mockImplementationOnce(() => {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    });

    // A throw inside the opener's Promise executor used to reject the cached
    // promise, so every later caller inherited the same rejection forever.
    const failed = await openSharedDatabase();
    expect(failed.success).toBe(false);
    expect(failed.reason).toBe("failed");
    expect(failed.error).toMatch(/denied/);

    open.mockRestore();
    const recovered = await openSharedDatabase();
    expect(recovered.success).toBe(true);
  });

  it("treats an inaccessible indexedDB global as unavailable", async () => {
    const { isIndexedDBAvailable, openSharedDatabase } = await freshModule();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });

    try {
      expect(isIndexedDBAvailable()).toBe(false);
      await expect(openSharedDatabase()).resolves.toMatchObject({
        success: false,
        reason: "unavailable",
      });
    } finally {
      Object.defineProperty(globalThis, "indexedDB", {
        configurable: true,
        writable: true,
        value: new IDBFactory(),
      });
    }
  });

  it("identifies a blocked upgrade as such", async () => {
    const { openSharedDatabase } = await freshModule();
    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });

    try {
      const blocked = await openSharedDatabase();
      expect(blocked).toMatchObject({ success: false, reason: "blocked" });
    } finally {
      blocker.close();
    }
  });

  /** The blocked request lands by itself once the other tab lets go; nothing has to re-issue it. */
  async function untilOpen(openSharedDatabase: () => Promise<{ success: boolean }>): Promise<void> {
    for (let attempt = 0; attempt < 200; attempt++) {
      if ((await openSharedDatabase()).success) return;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    throw new Error("The shared database never opened after the blocking connection closed.");
  }

  it("tells every call made while still blocked, at once and without opening again", async () => {
    const { openSharedDatabase } = await freshModule();
    const open = jest.spyOn(indexedDB, "open");
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const blocker = await holdPreviousVersion();

    try {
      const first = await openSharedDatabase();
      expect(first).toMatchObject({ success: false, reason: "blocked" });
      const opensBefore = open.mock.calls.length;

      // A caller that waited here used to wait for as long as the other tab
      // stayed open, with nothing on screen: an empty library, read as data loss.
      const second = await openSharedDatabase();
      const third = await openSharedDatabase();
      expect(second).toEqual(first);
      expect(third).toEqual(first);
      expect(open.mock.calls.length).toBe(opensBefore);

      blocker.close();
      await untilOpen(openSharedDatabase);
      expect(open.mock.calls.length).toBe(opensBefore);
    } finally {
      blocker.close();
      open.mockRestore();
      warn.mockRestore();
    }
  });

  it("keeps exactly one connection when a blocked open is retried", async () => {
    const { openSharedDatabase } = await freshModule();

    // Track every connection the module obtains and every close() it issues.
    const created: IDBDatabase[] = [];
    const realOpen = indexedDB.open.bind(indexedDB);
    const open = jest.spyOn(indexedDB, "open").mockImplementation((name, version) => {
      const request = realOpen(name, version);
      request.addEventListener("success", () => created.push(request.result));
      return request;
    });
    const close = jest.spyOn(IDBDatabase.prototype, "close");

    const blocker = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("placeholder", { keyPath: "id" });
    });
    try {
      const blocked = await openSharedDatabase();
      expect(blocked.success).toBe(false);

      // The blocked request is still live; closing the blocker lets it finish,
      // and the retries that follow must end up sharing its one connection.
      blocker.close();
      await untilOpen(openSharedDatabase);
      const retried = await openSharedDatabase();
      expect(retried.success).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 50));

      const moduleConnections = created.filter((connection) => connection !== blocker);
      const stillOpen = moduleConnections.filter(
        (connection) => !(close.mock.instances as unknown[]).includes(connection)
      );
      expect(stillOpen).toHaveLength(1);
      expect(stillOpen[0]).toBe(retried.db);
    } finally {
      blocker.close();
      close.mockRestore();
      open.mockRestore();
    }
  });
});

describe("a tab left behind by another tab", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** The module with the staleness signal that belongs to the same load of it. */
  async function freshModules() {
    const database = await freshModule();
    const { staleTab } = await import("@/core/lib/storage/staleTab");
    return { ...database, staleTab };
  }

  it("says the page is outdated when the database is already on a newer release", async () => {
    // A tab on the next release opened first and upgraded the database. This
    // tab's open asks for a lower version and the browser refuses it; the page
    // used to get the raw VersionError text and no hint that a reload fixes it.
    (await openRaw(SHARED_DB_CONFIG.version + 1)).close();
    const { openSharedDatabase, sharedDatabaseCorruption, staleTab } = await freshModules();

    const result = await openSharedDatabase();

    expect(result).toEqual({
      db: null,
      success: false,
      reason: "outdated",
      error: "RetroStack was updated in another tab. Reload this tab to keep saving.",
    });
    expect(staleTab.getState()).toEqual({ isStale: true, message: result.error });
    // The database is fine. Offering to reset it would delete what the newer tab holds.
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(false);
  });

  it("tells the page when its connection is closed for another tab's upgrade", async () => {
    const { openSharedDatabase, staleTab } = await freshModules();
    await openSharedDatabase();
    const heard: unknown[] = [];
    staleTab.subscribe((state) => heard.push(state));
    expect(staleTab.getState().isStale).toBe(false);

    // The other tab, on the next release.
    const newer = await openRaw(SHARED_DB_CONFIG.version + 1);

    const expected = {
      isStale: true,
      message: "RetroStack was updated in another tab. Reload this tab to keep saving.",
    };
    expect(heard).toEqual([expected]);
    expect(staleTab.getState()).toEqual(expected);
    newer.close();
  });

  it("says so differently when the other tab deleted the database instead", async () => {
    const { openSharedDatabase, staleTab } = await freshModules();
    await openSharedDatabase();

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(SHARED_DB_CONFIG.name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    expect(staleTab.getState()).toEqual({
      isStale: true,
      message: "RetroStack's stored data was reset in another tab. Reload this tab to keep saving.",
    });
  });

  it("is not told anything by its own reset", async () => {
    const { openSharedDatabase, resetSharedDatabase, staleTab } = await freshModules();
    await openSharedDatabase();

    await resetSharedDatabase();

    expect(staleTab.getState().isStale).toBe(false);
  });
});

describe("resetSharedDatabase", () => {
  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rejects when another connection blocks the deletion instead of hanging", async () => {
    const { openSharedDatabase, resetSharedDatabase } = await freshModule();
    await openSharedDatabase();

    // A foreign connection with no onversionchange handler: it never yields,
    // which is what the recovery dialog faced when another tab was open.
    const holder = await openRaw(SHARED_DB_CONFIG.version);

    try {
      const outcome = await Promise.race([
        resetSharedDatabase().then(
          () => "resolved" as const,
          (error: Error) => error
        ),
        new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 1000)),
      ]);

      expect(outcome).toBeInstanceOf(Error);
      expect((outcome as Error).message).toMatch(/another tab/i);
    } finally {
      // Always release the blocker: a pending delete keeps fake-indexeddb's
      // scheduler alive and would otherwise stop Jest from exiting.
      holder.close();
    }
  });
});

describe("resetToolStores", () => {
  const OWN = ["binary-editor-documents", "binary-editor-snapshots"];
  const KEY = "retrostack-test-recovery-copy";

  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    localStorage.setItem(KEY, "kept until the reset");
  });
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  function put(db: IDBDatabase, store: string, value: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction([store], "readwrite");
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function count(db: IDBDatabase, store: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const request = db.transaction([store], "readonly").objectStore(store).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  it("empties the tool's stores and keys, leaves everyone else's, clears the flag and reloads", async () => {
    const { openSharedDatabase, resetToolStores, sharedDatabaseCorruption, closeSharedDatabase } = await freshModule();
    const { db } = await openSharedDatabase();
    await put(db!, "binary-editor-documents", { id: "rom-1" });
    await put(db!, "chiptune-songs", { metadata: { id: "song-1" } });
    await put(db!, "vfs-nodes", { id: "file-1", parentId: "root", nameKey: "a" });
    localStorage.setItem("retrostack-test-someone-elses", "stays");
    sharedDatabaseCorruption.setCorrupted("could not read");
    const reload = jest.fn();

    await resetToolStores({ stores: OWN, localKeys: [KEY], reload });

    const after = (await openSharedDatabase()).db!;
    expect(await count(after, "binary-editor-documents")).toBe(0);
    expect(await count(after, "chiptune-songs")).toBe(1);
    expect(await count(after, "vfs-nodes")).toBe(1);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(localStorage.getItem("retrostack-test-someone-elses")).toBe("stays");
    expect(sharedDatabaseCorruption.isCorrupted()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    closeSharedDatabase();
  });

  it("deletes nothing while another tab holds the database, and says so", async () => {
    const { resetToolStores } = await freshModule();
    // A tab still on the previous release. The database is healthy; it is busy.
    const otherTab = await openRaw(SHARED_DB_CONFIG.version - 1, (db) => {
      db.createObjectStore("binary-editor-documents", { keyPath: "id" });
    });
    await put(otherTab, "binary-editor-documents", { id: "rom-1" });
    const reload = jest.fn();

    try {
      await expect(resetToolStores({ stores: OWN, localKeys: [KEY], reload })).rejects.toThrow(/another tab/i);

      expect(await count(otherTab, "binary-editor-documents")).toBe(1);
      expect(localStorage.getItem(KEY)).toBe("kept until the reset");
      expect(reload).not.toHaveBeenCalled();
    } finally {
      otherTab.close();
    }
    // Nothing was queued behind the other tab either: closing it deletes nothing.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect((await indexedDB.databases()).map((entry) => entry.name)).toContain(SHARED_DB_CONFIG.name);
  });

  it("deletes the whole database only when the stores cannot be cleared", async () => {
    const { openSharedDatabase, resetToolStores } = await freshModule();
    await openSharedDatabase();
    const transaction = jest.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(() => {
      throw new DOMException("Internal error opening backing store", "UnknownError");
    });
    const reload = jest.fn();

    try {
      await resetToolStores({ stores: OWN, localKeys: [KEY], reload });
    } finally {
      transaction.mockRestore();
    }

    expect((await indexedDB.databases()).map((entry) => entry.name)).not.toContain(SHARED_DB_CONFIG.name);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("rejects without reloading when that deletion is blocked", async () => {
    const { openSharedDatabase, resetToolStores } = await freshModule();
    await openSharedDatabase();
    const holder = await openRaw(SHARED_DB_CONFIG.version);
    const transaction = jest.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(() => {
      throw new DOMException("Internal error opening backing store", "UnknownError");
    });
    const reload = jest.fn();

    try {
      await expect(resetToolStores({ stores: OWN, localKeys: [KEY], reload })).rejects.toThrow(/another tab/i);
      expect(reload).not.toHaveBeenCalled();
      expect(localStorage.getItem(KEY)).toBe("kept until the reset");
    } finally {
      transaction.mockRestore();
      holder.close();
    }
  });

  it("still clears the keys and reloads in a browser with no IndexedDB", async () => {
    const { resetToolStores } = await freshModule();
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
    const reload = jest.fn();

    await resetToolStores({ stores: OWN, localKeys: [KEY], reload });

    expect(localStorage.getItem(KEY)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

/*
 * The binary editor's snapshots when the shared database cannot be opened.
 *
 * Every read wrote "Failed to open shared database for snapshots" as an error:
 * once per document card in the library, and in a private window, where there
 * is no database to open, on every visit. A browser without a database is not
 * an error, and a failed open does not get more failed by being reported again.
 *
 * In a browser with no database the documents are kept in localStorage. The
 * snapshots were not: listing them gave nothing and saving one was refused
 * with "Please refresh the page", which a refresh cannot fix. The store built
 * for them had no caller.
 */
import type { DatabaseOpenResult } from "@/core/lib/storage/database";

let mockOpened: DatabaseOpenResult;
jest.mock("@/core/lib/storage/database", () => ({
  ...jest.requireActual("@/core/lib/storage/database"),
  openSharedDatabase: async () => mockOpened,
}));

/** The module as a new session loads it: what has been logged once is its own to remember. */
async function freshSnapshots() {
  jest.resetModules();
  return import("@/tools/binary-editor/lib/storage/snapshots");
}

let error: jest.SpyInstance;
let warn: jest.SpyInstance;
beforeEach(() => {
  localStorage.clear();
  error = jest.spyOn(console, "error").mockImplementation(() => {});
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("the binary editor's snapshots without a database", () => {
  it("keeps a snapshot in localStorage where the browser has no database, lists it, and says so once", async () => {
    mockOpened = { db: null, success: false, reason: "unavailable", error: "IndexedDB is not available" };
    const { createBinarySnapshot, getSnapshotsForDocument, indexedDBSnapshotStorage, saveSnapshot } = await freshSnapshots();
    const kept = createBinarySnapshot("doc-a", "Before the patch", new Uint8Array([1, 2, 3]));

    await saveSnapshot(kept);

    expect(await getSnapshotsForDocument("doc-a")).toEqual([kept]);
    expect(await getSnapshotsForDocument("doc-b")).toEqual([]);
    expect(await indexedDBSnapshotStorage.getSnapshotById(kept.id)).toEqual(kept);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("[binary-editor] this browser has no database; snapshots are kept in localStorage");
    expect(error).not.toHaveBeenCalled();
  });

  it("finds that snapshot again in the next session", async () => {
    mockOpened = { db: null, success: false, reason: "unavailable", error: "IndexedDB is not available" };
    const first = await freshSnapshots();
    const kept = first.createBinarySnapshot("doc-next", "Kept across a reload", new Uint8Array([9, 8, 7]));
    await first.saveSnapshot(kept);

    const next = await freshSnapshots();

    expect(await next.getSnapshotsForDocument("doc-next")).toEqual([kept]);
    expect(next.restoreBinarySnapshot((await next.indexedDBSnapshotStorage.getById(kept.id))!)).toEqual(new Uint8Array([9, 8, 7]));
  });

  // Only a browser with no database at all: a store that failed to open may hold snapshots the next visit can read.
  it("does not turn to localStorage for a database that failed to open: a save says it could not be made", async () => {
    mockOpened = { db: null, success: false, reason: "failed", error: "The database could not be opened." };
    const { createBinarySnapshot, getSnapshotsForDocument, saveSnapshot } = await freshSnapshots();

    await expect(saveSnapshot(createBinarySnapshot("doc-f", "Lost", new Uint8Array([1])))).rejects.toThrow("Snapshots not available");
    expect(await getSnapshotsForDocument("doc-f")).toEqual([]);
  });

  it("reports a database that failed to open once, as an error, with the opener's reason", async () => {
    mockOpened = { db: null, success: false, reason: "failed", error: "The database could not be opened." };
    const { getSnapshotsForDocument } = await freshSnapshots();

    expect(await getSnapshotsForDocument("doc-a")).toEqual([]);
    expect(await getSnapshotsForDocument("doc-b")).toEqual([]);

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("[binary-editor] snapshots are not available: the shared database did not open (failed):", "The database could not be opened.");
    expect(warn).not.toHaveBeenCalled();
  });
});

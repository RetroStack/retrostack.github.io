/*
 * The binary editor's snapshots when the shared database cannot be opened.
 *
 * Every read wrote "Failed to open shared database for snapshots" as an error:
 * once per document card in the library, and in a private window, where there
 * is no database to open, on every visit. A browser without a database is not
 * an error, and a failed open does not get more failed by being reported again.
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
  error = jest.spyOn(console, "error").mockImplementation(() => {});
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("the binary editor's snapshots without a database", () => {
  it("warns once that a browser has none, however many documents are asked about, and lists no snapshots", async () => {
    mockOpened = { db: null, success: false, reason: "unavailable", error: "IndexedDB is not available" };
    const { getSnapshotsForDocument } = await freshSnapshots();

    expect(await getSnapshotsForDocument("doc-a")).toEqual([]);
    expect(await getSnapshotsForDocument("doc-b")).toEqual([]);
    expect(await getSnapshotsForDocument("doc-c")).toEqual([]);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("[binary-editor] snapshots are not available: this browser has no database to keep them in");
    expect(error).not.toHaveBeenCalled();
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

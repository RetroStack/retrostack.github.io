/**
 * Songs saved before they became files.
 *
 * Until the file store, the library kept its songs in the shared database's
 * `chiptune-songs` store, or in localStorage where there was no IndexedDB.
 * The library reads the file store now, so a returning user's songs have to
 * be brought across, once, or they are not there.
 */

import { IDBFactory } from "fake-indexeddb";
import { createMemoryStorage, type IEnumerableKeyValueStorage } from "@/core/lib/storage/interfaces";
import { CHIPTUNE_STORES } from "@/core/lib/storage/keyGenerator";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { fromSerializedSong, toSerializedSong, type SerializedSong } from "../interfaces";
import { CHIPTUNE_SONGS_FOLDER, CHIPTUNE_STORAGE_KEY_FALLBACK, CHIPTUNE_STORAGE_KEY_VFS_ADOPTION } from "../keys";
import { adoptLegacySongs, type LegacySongSource } from "../legacyAdoption";
import { createVfsSongStore } from "../vfsSongs";

let fs: FileSystem;
let kv: IEnumerableKeyValueStorage;

beforeEach(async () => {
  let clock = 50_000;
  fs = await createMemoryFileSystem({ now: () => (clock += 1) });
  kv = createMemoryStorage();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** A record as the old store kept one. */
function legacy(id: string, metadata: Partial<SerializedSong["metadata"]> = {}): SerializedSong {
  const song = addTrack(createSong(metadata.name ?? id), "ay").song;
  return toSerializedSong({ ...song, metadata: { ...song.metadata, id, createdAt: 1_000, updatedAt: 2_000, ...metadata } });
}

function sourceOf(...records: unknown[]): LegacySongSource & { reads: number } {
  const source = {
    reads: 0,
    read: async () => {
      source.reads += 1;
      return records;
    },
  };
  return source;
}

const adopt = (source: LegacySongSource) => adoptLegacySongs({ fs, source, kvStorage: kv });
const library = () => createVfsSongStore(fs);

describe("bringing an earlier release's songs into the file store", () => {
  it("brings a song across as a file under its own id, with everything it had", async () => {
    const record = legacy("song-1", { name: "Intro", description: "The opening", author: "Me", isPinned: true, tags: ["demo"] });

    expect(await adopt(sourceOf(record))).toEqual({ adopted: 1, failed: 0 });

    expect(fs.stat(`${CHIPTUNE_SONGS_FOLDER}/Intro.rsong.json`)).toMatchObject({ id: "song-1", typeId: "song", toolId: "chiptune", isPinned: true, tags: ["demo"] });
    const adopted = (await library().load("song-1"))!;
    expect(fromSerializedSong(adopted)).toEqual(fromSerializedSong(record));
    expect(adopted.chipsKey).toBe("ay");
  });

  it("keeps the day a song was made and the day it was last changed", async () => {
    await adopt(sourceOf(legacy("old", { createdAt: 111, updatedAt: 222 })));

    expect((await library().load("old"))!.metadata).toMatchObject({ createdAt: 111, updatedAt: 222 });
  });

  it("brings the example songs across as the built-ins they are, so seeding finds them there", async () => {
    const [example] = builtinSongs();
    const record = toSerializedSong({ ...example!, metadata: { ...example!.metadata, isPinned: true } });

    await adopt(sourceOf(record));

    expect((await library().load(example!.metadata.id))!.metadata).toMatchObject({ id: example!.metadata.id, isBuiltIn: true, isPinned: true });
  });

  it("gives two songs of one name files of their own, and loses neither", async () => {
    await adopt(sourceOf(legacy("a", { name: "Same" }), legacy("b", { name: "Same" })));

    expect((await library().all()).map((song) => [song.metadata.id, song.metadata.name]).sort()).toEqual([
      ["a", "Same"],
      ["b", "Same"],
    ]);
  });

  it("gives a record older than a field the field's default, as every reader of the old store did", async () => {
    const old = legacy("old") as Partial<SerializedSong>;
    delete old.chords;
    delete old.sections;

    await adopt(sourceOf(old));

    expect((await library().load("old"))!).toMatchObject({ chords: [], sections: [] });
  });

  it("adopts once: the next run reads nothing, and a song deleted since stays deleted", async () => {
    const source = sourceOf(legacy("kept"), legacy("deleted"));
    await adopt(source);
    await library().remove("deleted");

    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });

    expect(source.reads).toBe(1);
    expect(fs.statById("deleted")).toBeNull();
    expect(fs.statById("kept")).not.toBeNull();
  });

  it("goes on from where a run stopped: what came across is left alone, what did not is tried again", async () => {
    const source = sourceOf(legacy("first", { updatedAt: 1 }), legacy("second", { updatedAt: 2 }));
    const write = jest.spyOn(fs, "writeFile");
    // The second song's write fails, as a full disk or a closed tab would have it.
    write.mockImplementationOnce(write.getMockImplementation() ?? Object.getPrototypeOf(fs).writeFile.bind(fs)).mockRejectedValueOnce(new Error("the write was cut short"));

    expect(await adopt(source)).toEqual({ adopted: 1, failed: 1 });
    expect(fs.statById("second")).toBeNull();
    write.mockRestore();

    // The user changes the one that came across; the next run must not put the old song back.
    const changed = fromSerializedSong((await library().load("first"))!);
    await library().save({ ...changed, metadata: { ...changed.metadata, description: "changed since" } });

    expect(await adopt(source)).toEqual({ adopted: 1, failed: 0 });
    expect((await library().load("first"))!.metadata.description).toBe("changed since");
    expect(fs.statById("second")).not.toBeNull();
    // And with nothing left to try, the old store is not read again.
    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });
    expect(source.reads).toBe(2);
  });

  it("leaves a song that is a file already as it is, when the record of the adoption is lost", async () => {
    const source = sourceOf(legacy("song-1", { description: "as it was in the old store" }));
    await adopt(source);
    const changed = fromSerializedSong((await library().load("song-1"))!);
    await library().save({ ...changed, metadata: { ...changed.metadata, description: "changed since" } });
    kv.removeItem(CHIPTUNE_STORAGE_KEY_VFS_ADOPTION);

    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });

    expect((await library().load("song-1"))!.metadata.description).toBe("changed since");
  });

  it("passes over what was never a song the library could list, and is done all the same", async () => {
    const source = sourceOf(null, "a string", 7, {}, { metadata: null }, { metadata: { id: "", name: "No id" } }, { metadata: { id: "no-name" } }, legacy("real"));

    expect(await adopt(source)).toEqual({ adopted: 1, failed: 0 });

    expect((await library().all()).map((song) => song.metadata.id)).toEqual(["real"]);
    // Nothing is left to try again, so the old store is not read on every visit for their sake.
    expect(await adopt(source)).toEqual({ adopted: 0, failed: 0 });
    expect(source.reads).toBe(1);
  });

  it("adopts nothing when the old store cannot be read, and tries again on the next visit", async () => {
    const read = jest.fn<Promise<unknown[]>, []>().mockRejectedValueOnce(new Error("blocked")).mockResolvedValue([legacy("song-1")]);

    expect(await adopt({ read })).toEqual({ adopted: 0, failed: 1 });
    expect(await adopt({ read })).toEqual({ adopted: 1, failed: 0 });
  });

  it("runs one at a time, so two pages opening together bring each song across once", async () => {
    const source = sourceOf(legacy("song-1"), legacy("song-2"));
    const write = jest.spyOn(fs, "writeFile");

    const reports = await Promise.all([adopt(source), adopt(source)]);

    expect(reports.map((report) => report.adopted).sort()).toEqual([0, 2]);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("goes on adopting when the record of it cannot be kept", async () => {
    jest.spyOn(kv, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(await adopt(sourceOf(legacy("song-1")))).toEqual({ adopted: 1, failed: 0 });
    expect(fs.statById("song-1")).not.toBeNull();
  });
});

describe("what an earlier release left in the browser", () => {
  const STORE = CHIPTUNE_STORES.main;

  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
  });

  async function fresh() {
    jest.resetModules();
    const { openSharedDatabase } = await import("@/core/lib/storage/database");
    const adoption = await import("../legacyAdoption");
    const { db } = await openSharedDatabase();
    if (!db) throw new Error("The shared database did not open.");
    const put = (record: unknown) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction([STORE], "readwrite");
        transaction.objectStore(STORE).put(record);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    const stored = () =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = db.transaction([STORE], "readonly").objectStore(STORE).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    return { ...adoption, put, stored };
  }

  const ids = (records: unknown[]) => (records as SerializedSong[]).map((record) => record.metadata.id).sort();

  it("reads the shared database's songs", async () => {
    const { browserLegacySource: source, put } = await fresh();
    await put(legacy("idb-1", { name: "From the database" }));

    const records = (await source().read()) as SerializedSong[];

    expect(records).toHaveLength(1);
    expect(records[0]!.metadata).toMatchObject({ id: "idb-1", name: "From the database" });
  });

  it("reads the songs a browser without a database kept in localStorage, and a song in both places once", async () => {
    const { browserLegacySource: source, put } = await fresh();
    localStorage.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, JSON.stringify([legacy("local-only"), legacy("both", { description: "the local copy" })]));
    await put(legacy("both", { description: "the database's copy" }));

    const records = (await source().read()) as SerializedSong[];

    expect(ids(records)).toEqual(["both", "local-only"]);
    // The database's copy is the one that was being written while there was a database.
    expect(records.find((record) => record.metadata.id === "both")!.metadata.description).toBe("the database's copy");
  });

  it("reads a localStorage list it cannot parse as no songs, and leaves it exactly as it is", async () => {
    const { browserLegacySource: source, put } = await fresh();
    localStorage.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, "{not json");
    await put(legacy("idb-1"));
    const keysBefore = Object.keys(localStorage).sort();

    expect(ids(await source().read())).toEqual(["idb-1"]);

    expect(localStorage.getItem(CHIPTUNE_STORAGE_KEY_FALLBACK)).toBe("{not json");
    expect(Object.keys(localStorage).sort()).toEqual(keysBefore);
  });

  it("leaves the old records where they are", async () => {
    const { browserLegacySource: source, adoptLegacySongs: run, put, stored } = await fresh();
    await put(legacy("idb-1"));
    localStorage.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, JSON.stringify([legacy("local-1")]));

    expect(await run({ fs, source: source(), kvStorage: kv })).toEqual({ adopted: 2, failed: 0 });

    expect(await stored()).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(CHIPTUNE_STORAGE_KEY_FALLBACK)!)).toHaveLength(1);
    expect(fs.statById("idb-1")).not.toBeNull();
    expect(fs.statById("local-1")).not.toBeNull();
  });
});

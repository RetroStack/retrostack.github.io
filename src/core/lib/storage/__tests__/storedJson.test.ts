/**
 * Reading a tool's JSON out of key-value storage.
 *
 * Every localStorage fallback read its value, found it unreadable, carried on
 * with an empty list, and wrote that list back at the next save: one bad byte
 * and the whole library was replaced by whatever was saved next. These tests
 * pin the one rule that stops it - the raw value is kept before anything can
 * overwrite it - and the two classes that nothing else in the app exercises.
 */
import { createMemoryStorage } from "../interfaces";
import { LocalStorageEntityStorage, type LocalStorageEntityConfig } from "../localStorageEntityStorage";
import { LocalStorageSnapshotStorage } from "../localStorageSnapshotStorage";
import { corruptKeyFor, readStoredJson } from "../storedJson";

const KEY = "retrostack-test-songs";
const isList = (value: unknown): value is string[] => Array.isArray(value);

describe("readStoredJson", () => {
  let error: jest.SpyInstance;
  beforeEach(() => {
    error = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => error.mockRestore());

  it("returns what is stored", () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, JSON.stringify(["a", "b"]));

    expect(readStoredJson(storage, KEY, isList)).toEqual(["a", "b"]);
    expect(storage.getItem(corruptKeyFor(KEY))).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });

  it("returns null for a key that was never written, and sets nothing aside", () => {
    const storage = createMemoryStorage();

    expect(readStoredJson(storage, KEY, isList)).toBeNull();
    expect(storage.keys()).toEqual([]);
  });

  it("keeps a value that will not parse, byte for byte, and says which key", () => {
    const storage = createMemoryStorage();
    const raw = '[{"name":"Neon Arcade","tracks":[';
    storage.setItem(KEY, raw);

    expect(readStoredJson(storage, KEY, isList)).toBeNull();

    expect(storage.getItem(corruptKeyFor(KEY))).toBe(raw);
    expect(storage.getItem(KEY)).toBe(raw);
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0][0])).toContain(KEY);
    expect(String(error.mock.calls[0][0])).toContain(corruptKeyFor(KEY));
  });

  it("keeps a value that parses but is not what the caller stores", () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, '{"songs":["a"]}');

    expect(readStoredJson(storage, KEY, isList)).toBeNull();
    expect(storage.getItem(corruptKeyFor(KEY))).toBe('{"songs":["a"]}');
  });

  it("sets it aside once: a later unreadable value does not replace the first", () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, "first{");
    readStoredJson(storage, KEY, isList);
    readStoredJson(storage, KEY, isList);
    storage.setItem(KEY, "second{");

    readStoredJson(storage, KEY, isList);

    expect(storage.getItem(corruptKeyFor(KEY))).toBe("first{");
    // Said when it was kept, not on every read after.
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("still answers when the copy cannot be written", () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, "{nope");
    jest.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(readStoredJson(storage, KEY, isList)).toBeNull();
    expect(error).toHaveBeenCalledTimes(2);
  });
});

describe("the core localStorage stores, when their index is unreadable", () => {
  interface Thing {
    id: string;
    name: string;
    updatedAt: number;
  }

  const config: LocalStorageEntityConfig<Thing> = {
    toolName: "test",
    getId: (thing) => thing.id,
    getName: (thing) => thing.name,
    getUpdatedAt: (thing) => thing.updatedAt,
    getCreatedAt: () => 1,
    getIsPinned: () => false,
    setIsPinned: (thing) => thing,
    setUpdatedAt: (thing, updatedAt) => ({ ...thing, updatedAt }),
    createCopy: (thing, id, name) => ({ ...thing, id, name }),
    serialize: (thing) => JSON.stringify(thing),
    deserialize: (data) => JSON.parse(data) as Thing,
  };

  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("keeps the entity index a save is about to replace", async () => {
    const storage = createMemoryStorage();
    const indexKey = "retrostack-test-ls-index";
    storage.setItem(indexKey, '[{"id":"lost-1"},{"id":"lost-2"');

    await new LocalStorageEntityStorage(config, storage).save({ id: "new", name: "New", updatedAt: 2 });

    expect(storage.getItem(corruptKeyFor(indexKey))).toBe('[{"id":"lost-1"},{"id":"lost-2"');
    expect(JSON.parse(storage.getItem(indexKey)!)).toHaveLength(1);
  });

  it("keeps the snapshot index a save is about to replace", async () => {
    const storage = createMemoryStorage();
    const indexKey = "retrostack-test-ls-snapshot-index";
    storage.setItem(indexKey, "not an index");
    const snapshots = new LocalStorageSnapshotStorage(
      {
        toolName: "test",
        getEntityId: (snapshot: { id: string; entityId: string; name: string; createdAt: number }) => snapshot.entityId,
        serialize: (snapshot) => JSON.stringify(snapshot),
        deserialize: (data) => JSON.parse(data),
      },
      storage,
    );

    await snapshots.save({ id: "s1", entityId: "e1", name: "Before", createdAt: 1 });

    expect(storage.getItem(corruptKeyFor(indexKey))).toBe("not an index");
  });
});

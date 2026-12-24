/**
 * The keys the two localStorage stores write under.
 *
 * They are where a browser without IndexedDB keeps a user's work, so a key
 * that changes by one character is a library that comes up empty. The keys
 * are built by the site's one key function now; these are the strings they
 * have always been.
 */
import { createMemoryStorage } from "../interfaces";
import { LocalStorageEntityStorage, type LocalStorageEntityConfig } from "../localStorageEntityStorage";
import { LocalStorageSnapshotStorage } from "../localStorageSnapshotStorage";

interface Thing {
  id: string;
  name: string;
  updatedAt: number;
}

const entityConfig = (toolName: string): LocalStorageEntityConfig<Thing> => ({
  toolName,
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
});

/** Every key the store holds, sorted. */
const keysOf = (storage: ReturnType<typeof createMemoryStorage>) => [...storage.keys()].sort();

describe("the keys of the localStorage stores", () => {
  it("keeps entities under the tool's ls-index and ls-entity-<id>", async () => {
    const storage = createMemoryStorage();
    const entities = new LocalStorageEntityStorage(entityConfig("character-editor"), storage);

    await entities.save({ id: "set-1", name: "One", updatedAt: 1 });
    await entities.save({ id: "set-2", name: "Two", updatedAt: 2 });

    expect(keysOf(storage)).toEqual([
      "retrostack-character-editor-ls-entity-set-1",
      "retrostack-character-editor-ls-entity-set-2",
      "retrostack-character-editor-ls-index",
    ]);
  });

  it("keeps snapshots under the tool's ls-snapshot-index and ls-snapshot-<id>", async () => {
    const storage = createMemoryStorage();
    const snapshots = new LocalStorageSnapshotStorage(
      {
        toolName: "binary-editor",
        getEntityId: (snapshot: { id: string; entityId: string; name: string; createdAt: number }) => snapshot.entityId,
        serialize: (snapshot) => JSON.stringify(snapshot),
        deserialize: (data) => JSON.parse(data),
      },
      storage,
    );

    await snapshots.save({ id: "snap-1", entityId: "doc-1", name: "Before", createdAt: 1 });

    expect(keysOf(storage)).toEqual(["retrostack-binary-editor-ls-snapshot-index", "retrostack-binary-editor-ls-snapshot-snap-1"]);
  });

  it("reads back what an earlier build wrote under those keys", async () => {
    const storage = createMemoryStorage();
    storage.setItem("retrostack-test-ls-entity-old", JSON.stringify({ id: "old", name: "From before", updatedAt: 5 }));
    storage.setItem("retrostack-test-ls-index", JSON.stringify([{ id: "old", name: "From before", updatedAt: 5, createdAt: 1, isPinned: false }]));

    const entities = new LocalStorageEntityStorage(entityConfig("test"), storage);

    expect(await entities.getById("old")).toEqual({ id: "old", name: "From before", updatedAt: 5 });
    expect((await entities.getAll()).map((thing) => thing.id)).toEqual(["old"]);
  });
});

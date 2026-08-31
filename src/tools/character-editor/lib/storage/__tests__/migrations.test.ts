/**
 * Characterization tests for the character-set schema migrations.
 *
 * These are written against the migration code as it stands today, before it
 * is moved anywhere. Their whole purpose is to stay green across that move: if
 * the extraction drops a cursor or changes when one runs, these fail.
 *
 * They drive the real entry point - CharacterStorage.initialize() - rather
 * than the migration functions directly, so they keep testing the observable
 * behaviour rather than the current structure.
 */

import { IDBFactory } from "fake-indexeddb";
import { SHARED_DB_CONFIG } from "@/core/lib/storage/keyGenerator";

const STORE = "character-editor-sets";

type SeedRecord = {
  metadata: Record<string, unknown>;
  sizeKey?: string;
  characters?: unknown[];
};

/**
 * Build a database at `version` containing `records`, using only raw
 * IndexedDB. This stands in for a user whose browser last ran an older build.
 */
function seedDatabaseAtVersion(version: number, records: SeedRecord[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "metadata.id" });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction([STORE], "readwrite");
      const store = tx.objectStore(STORE);
      for (const record of records) {
        store.put(record);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error);
  });
}

/** Read every record straight out of the store, bypassing deserialization. */
function readAllRaw(): Promise<SeedRecord[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARED_DB_CONFIG.name);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction([STORE], "readonly");
      const getAll = tx.objectStore(STORE).getAll();
      getAll.onsuccess = () => {
        db.close();
        resolve(getAll.result as SeedRecord[]);
      };
      getAll.onerror = () => reject(getAll.error);
    };
    request.onerror = () => reject(request.error);
  });
}

/** Run the storage layer's own initialization against the seeded database. */
async function runMigrations() {
  jest.resetModules();
  const { characterStorage } = await import("@/tools/character-editor/lib/storage/storage");
  await characterStorage.initialize();
}

function makeRecord(id: string, metadata: Record<string, unknown> = {}): SeedRecord {
  return {
    metadata: { id, name: `set-${id}`, ...metadata },
    sizeKey: "8x8",
    characters: [],
  };
}

/*
 * The first test in this file pays for the whole storage module: `runMigrations`
 * calls `jest.resetModules()` and re-imports it, and `initialize()` then seeds
 * 117 built-in sets from a 3.85 MB fixture. That is real work, not a hang, and
 * under a full-suite coverage run it goes past Jest's 5 s default - which is why
 * this file failed roughly one run in five and never on its own.
 */
jest.setTimeout(30_000);

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe("character set migrations", () => {
  it("adds manufacturer and system fields to v1 records", async () => {
    await seedDatabaseAtVersion(1, [makeRecord("a")]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata).toHaveProperty("manufacturer");
    expect(record.metadata).toHaveProperty("system");
  });

  it("adds isPinned to records predating v3", async () => {
    await seedDatabaseAtVersion(2, [makeRecord("a")]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.isPinned).toBe(false);
  });

  it("does not overwrite an existing isPinned value", async () => {
    await seedDatabaseAtVersion(2, [makeRecord("a", { isPinned: true })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.isPinned).toBe(true);
  });

  it("derives origin from isBuiltIn for records predating v8", async () => {
    await seedDatabaseAtVersion(7, [
      makeRecord("builtin", { isBuiltIn: true }),
      makeRecord("user", { isBuiltIn: false }),
    ]);

    await runMigrations();

    const records = await readAllRaw();
    const byId = Object.fromEntries(records.map((r) => [r.metadata.id, r.metadata]));
    expect(byId.builtin.origin).toBe("binary");
    expect(byId.user.origin).toBe("created");
  });

  it("converts the retired \"imported\" origin to \"binary\" for v8 records", async () => {
    await seedDatabaseAtVersion(8, [makeRecord("a", { origin: "imported" })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.origin).toBe("binary");
  });

  it("converts a retired \"imported\" origin on databases older than v8", async () => {
    // The v9 step used to be gated on `oldVersion >= 8`, so a database at v7
    // ran the v8 step (which leaves a defined origin alone) and then skipped
    // the conversion entirely, keeping "imported" forever.
    await seedDatabaseAtVersion(7, [makeRecord("a", { origin: "imported" })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.origin).toBe("binary");
  });

  it("applies every migration when several apply to the same record", async () => {
    // Each migration used to open its own cursor over the same store in one
    // transaction. Interleaved cursors overwrote each other's changes, so a
    // record crossing more than one boundary lost fields.
    await seedDatabaseAtVersion(1, [makeRecord("a", { isBuiltIn: true })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata).toMatchObject({
      manufacturer: "",
      system: "",
      isPinned: false,
      locale: "",
      notes: [],
      origin: "binary",
    });
  });

  it("leaves an already-valid origin untouched", async () => {
    await seedDatabaseAtVersion(8, [makeRecord("a", { origin: "created" })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.origin).toBe("created");
  });

  it("brings a v1 database all the way forward in one upgrade", async () => {
    await seedDatabaseAtVersion(1, [makeRecord("a", { isBuiltIn: false })]);

    await runMigrations();

    const [record] = await readAllRaw();
    expect(record.metadata.isPinned).toBe(false);
    expect(record.metadata.origin).toBe("created");
    expect(record.metadata).toHaveProperty("manufacturer");
    expect(record.metadata).toHaveProperty("locale");
  });
});

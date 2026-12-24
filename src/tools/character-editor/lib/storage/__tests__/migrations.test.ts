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
import { readAllRaw, seedDatabaseAtVersion } from "@/core/lib/storage/__tests__/idbTestUtils";

const STORE = "character-editor-sets";

type SeedRecord = {
  metadata: Record<string, unknown>;
  sizeKey?: string;
  characters?: unknown[];
};

/** Run the storage layer's own initialization against the seeded database. */
async function runMigrations() {
  jest.resetModules();
  const { characterStorage } = await import("@/tools/character-editor/lib/storage/characterStorage");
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
    await seedDatabaseAtVersion(1, STORE, [makeRecord("a")]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata).toHaveProperty("manufacturer");
    expect(record.metadata).toHaveProperty("system");
  });

  it("adds isPinned to records predating v3", async () => {
    await seedDatabaseAtVersion(2, STORE, [makeRecord("a")]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.isPinned).toBe(false);
  });

  it("does not overwrite an existing isPinned value", async () => {
    await seedDatabaseAtVersion(2, STORE, [makeRecord("a", { isPinned: true })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.isPinned).toBe(true);
  });

  it("derives origin from isBuiltIn for records predating v8", async () => {
    await seedDatabaseAtVersion(7, STORE, [
      makeRecord("builtin", { isBuiltIn: true }),
      makeRecord("user", { isBuiltIn: false }),
    ]);

    await runMigrations();

    const records = await readAllRaw<SeedRecord>(STORE);
    const byId = Object.fromEntries(records.map((r) => [r.metadata.id, r.metadata]));
    expect(byId.builtin.origin).toBe("binary");
    expect(byId.user.origin).toBe("created");
  });

  it("converts the retired \"imported\" origin to \"binary\" for v8 records", async () => {
    await seedDatabaseAtVersion(8, STORE, [makeRecord("a", { origin: "imported" })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.origin).toBe("binary");
  });

  it("converts a retired \"imported\" origin on databases older than v8", async () => {
    // The v9 step used to be gated on `oldVersion >= 8`, so a database at v7
    // ran the v8 step (which leaves a defined origin alone) and then skipped
    // the conversion entirely, keeping "imported" forever.
    await seedDatabaseAtVersion(7, STORE, [makeRecord("a", { origin: "imported" })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.origin).toBe("binary");
  });

  it("applies every migration when several apply to the same record", async () => {
    // Each migration used to open its own cursor over the same store in one
    // transaction. Interleaved cursors overwrote each other's changes, so a
    // record crossing more than one boundary lost fields.
    await seedDatabaseAtVersion(1, STORE, [makeRecord("a", { isBuiltIn: true })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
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
    await seedDatabaseAtVersion(8, STORE, [makeRecord("a", { origin: "created" })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.origin).toBe("created");
  });

  it("brings a v1 database all the way forward in one upgrade", async () => {
    await seedDatabaseAtVersion(1, STORE, [makeRecord("a", { isBuiltIn: false })]);

    await runMigrations();

    const [record] = await readAllRaw<SeedRecord>(STORE);
    expect(record.metadata.isPinned).toBe(false);
    expect(record.metadata.origin).toBe("created");
    expect(record.metadata).toHaveProperty("manufacturer");
    expect(record.metadata).toHaveProperty("locale");
  });
});

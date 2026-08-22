/**
 * Schema migrations for the character-set store.
 *
 * These used to live inside the character editor's own `indexedDB.open`
 * handler, which competed with `openSharedDatabase` to create the same
 * database at the same version. Whichever ran first decided the schema, and
 * the loser's stores were never created. Moving the migrations here leaves a
 * single upgrade handler owning the schema.
 *
 * Behaviour is unchanged from the consolidated single-pass version: every
 * applicable transformation is applied to a record before it is written once.
 * Opening a cursor per migration - the original shape - let interleaved
 * cursors overwrite each other's changes.
 */

/** Schema version at which the last record-level migration was introduced. */
const LAST_RECORD_MIGRATION_VERSION = 9;

/**
 * Apply record-level migrations to the character-set store.
 *
 * Safe to call for any `oldVersion`; it returns immediately when there is
 * nothing to do, and each transformation is individually guarded so a record
 * that already carries a field is left alone.
 *
 * Must be called from within an `onupgradeneeded` handler, with a store
 * belonging to that versionchange transaction.
 */
export function migrateCharacterSetRecords(store: IDBObjectStore, oldVersion: number): void {
  if (oldVersion >= LAST_RECORD_MIGRATION_VERSION) {
    return;
  }

  const cursorRequest = store.openCursor();
  cursorRequest.onsuccess = (event) => {
    const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
    if (!cursor) {
      return;
    }

    const record = cursor.value;
    const metadata = record?.metadata;

    if (metadata) {
      // v2: manufacturer and system
      if (oldVersion < 2) {
        if (metadata.manufacturer === undefined) metadata.manufacturer = "";
        if (metadata.system === undefined) metadata.system = "";
      }
      // v3: isPinned
      if (oldVersion < 3 && metadata.isPinned === undefined) {
        metadata.isPinned = false;
      }
      // v4: locale
      if (oldVersion < 4 && metadata.locale === undefined) {
        metadata.locale = "";
      }
      // v7: notes
      if (oldVersion < 7 && metadata.notes === undefined) {
        metadata.notes = [];
      }
      // v8: origin, derived from whether the set ships with the app
      if (oldVersion < 8 && metadata.origin === undefined) {
        metadata.origin = metadata.isBuiltIn ? "binary" : "created";
      }
      // v9: the "imported" origin was retired in favour of specific import
      // types. Rewrites only that exact value, so it is a no-op otherwise.
      if (oldVersion < 9 && metadata.origin === "imported") {
        metadata.origin = "binary";
      }
    }

    cursor.update(record);
    cursor.continue();
  };
}

/**
 * Adoption of character sets saved before they became files
 *
 * Until the virtual filesystem, the library kept its sets in the
 * `character-editor-sets` object store, or under a localStorage key in a
 * browser where IndexedDB would not open. The library reads the filesystem
 * now, so a returning user's sets have to be brought across once, or they are
 * simply not there.
 *
 * What the copy guarantees:
 *
 * - Nothing is taken away. The old records stay where they are, for good.
 * - Each set is adopted once. What was adopted is recorded per legacy id as it
 *   happens, so a run cut short resumes instead of starting over, and a set
 *   the user deletes afterwards does not come back.
 * - Nothing is adopted unless that record can be kept. Without it every page
 *   load would adopt the same sets again.
 * - One run at a time, across tabs where the browser has Web Locks.
 * - Snapshots and an unsaved autosave follow their set to its new id.
 *
 * A bundled set the old build had copied into its store is not adopted:
 * bundled content is seeded, and seeding runs first so an adopted set never
 * takes a bundled set's name.
 *
 * @module tools/character-editor/lib/storage/legacyAdoption
 */

import { createLogger } from "@/core/lib/log";
import { openSharedDatabase } from "@/core/lib/storage/database";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import { freeSetName } from "@/tools/character-editor/lib/library/setActions";
import {
  CHARACTER_EDITOR_SNAPSHOTS_STORE,
  CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
  CHARACTER_EDITOR_STORAGE_KEY_FALLBACK,
  CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION,
  CHARACTER_EDITOR_STORE_NAME,
} from "@/tools/character-editor/lib/storage/keys";

const log = createLogger("character-editor");

/** Where the sets of an earlier release are read from. */
export interface LegacySource {
  /** Every record the old build left, bundled copies included, unvalidated. */
  readSets(): Promise<unknown[]>;
  /** Point the snapshots of one set at the id it has now. Safe to repeat. */
  rekeySnapshots(fromId: string, toId: string): Promise<void>;
}

export interface LegacyAdoptionOptions {
  /** Saves a set that is new to the library and returns the id it was given. */
  save(set: SerializedCharacterSet): Promise<string>;
  nameExists(name: string): Promise<boolean>;
  source: LegacySource;
  /** Holds the record of what was adopted, and the autosave slot. */
  kvStorage?: IKeyValueStorage;
}

export interface LegacyAdoptionReport {
  /** Sets brought across by this run. */
  adopted: number;
  /** Sets that could not be saved, or whose snapshots could not follow; retried on the next load. */
  failed: number;
}

/** What has been adopted so far, as it is kept in localStorage. */
interface AdoptionRecord {
  /** True once a run finished with nothing left to retry. */
  complete: boolean;
  /** Legacy id to the id the set has in the filesystem. */
  adopted: Record<string, string>;
}

const LOCK_NAME = "retrostack-character-editor-vfs-adoption";

/** Runs in this page queue behind one another: two mounts of the library must not adopt side by side. */
let inPage: Promise<unknown> = Promise.resolve();

function oneAtATime<T>(run: () => Promise<T>): Promise<T> {
  const acrossTabs = (): Promise<T> =>
    typeof navigator !== "undefined" && navigator.locks
      ? (navigator.locks.request(LOCK_NAME, run) as Promise<T>)
      : run();
  const result = inPage.then(acrossTabs);
  inPage = result.catch(() => {});
  return result;
}

function readRecord(kvStorage: IKeyValueStorage): AdoptionRecord {
  try {
    const parsed = JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION) ?? "null") as
      | Partial<AdoptionRecord>
      | null;
    if (parsed && typeof parsed.adopted === "object" && parsed.adopted !== null) {
      return { complete: parsed.complete === true, adopted: { ...parsed.adopted } };
    }
  } catch {
    // Unreadable is treated as absent; the sets it named are found again by id below.
  }
  return { complete: false, adopted: {} };
}

/**
 * The id an adopted set has now, for the id the earlier release gave it.
 *
 * Bookmarks, and links kept in notes or sent to someone, still carry the old
 * id. Null when that id was never adopted.
 */
export function adoptedIdFor(
  legacyId: string,
  kvStorage: IKeyValueStorage = createLocalStorageWrapper(),
): string | null {
  const adopted = readRecord(kvStorage).adopted;
  return Object.prototype.hasOwnProperty.call(adopted, legacyId) ? adopted[legacyId] : null;
}

/** True when the record was written and reads back, which is the condition for adopting anything. */
function writeRecord(kvStorage: IKeyValueStorage, record: AdoptionRecord): boolean {
  const serialized = JSON.stringify(record);
  try {
    kvStorage.setItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION, serialized);
    return kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION) === serialized;
  } catch {
    return false;
  }
}

function isLegacySet(value: unknown): value is SerializedCharacterSet {
  if (typeof value !== "object" || value === null) return false;
  const set = value as Partial<SerializedCharacterSet>;
  return (
    typeof set.metadata === "object" &&
    set.metadata !== null &&
    typeof set.metadata.id === "string" &&
    set.metadata.id.length > 0 &&
    typeof set.metadata.name === "string" &&
    typeof set.config === "object" &&
    set.config !== null &&
    typeof set.binaryData === "string"
  );
}

/** An unsaved editing session of an adopted set must offer recovery under the id the set has now. */
function remapAutosave(kvStorage: IKeyValueStorage, fromId: string, toId: string): void {
  try {
    const raw = kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
    if (!raw) return;
    const slot = JSON.parse(raw) as { characterSetId?: string; entityId?: string };
    if (slot.characterSetId !== fromId && slot.entityId !== fromId) return;
    kvStorage.setItem(
      CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
      JSON.stringify({ ...slot, characterSetId: toId, entityId: toId }),
    );
  } catch (error) {
    log.warn("an unsaved session could not follow its set to the filesystem:", error);
  }
}

/**
 * Bring across every set of the user's that an earlier release saved and that
 * has not been adopted yet. Never throws for one set's sake: a set that fails
 * is counted, logged and retried on the next load.
 */
export function adoptLegacyCharacterSets(options: LegacyAdoptionOptions): Promise<LegacyAdoptionReport> {
  const kvStorage = options.kvStorage ?? createLocalStorageWrapper();

  return oneAtATime(async () => {
    const report: LegacyAdoptionReport = { adopted: 0, failed: 0 };
    const record = readRecord(kvStorage);
    if (record.complete) return report;

    if (!writeRecord(kvStorage, record)) {
      log.warn(
        "character sets saved by an earlier version were not brought across: " +
          "this browser would not record which ones had been, and they would be copied again on every visit",
      );
      return report;
    }

    const legacy = (await options.source.readSets()).filter(isLegacySet);

    for (const set of legacy) {
      if (set.metadata.isBuiltIn) continue;
      const legacyId = set.metadata.id;
      let id = record.adopted[legacyId];

      try {
        if (id === undefined) {
          const name = await freeSetName(set.metadata.name || "Untitled", options.nameExists);
          id = await options.save({
            metadata: { ...set.metadata, id: "", name, isBuiltIn: false },
            config: set.config,
            binaryData: set.binaryData,
          });
          record.adopted[legacyId] = id;
          writeRecord(kvStorage, record);
          report.adopted += 1;
        }
        await options.source.rekeySnapshots(legacyId, id);
        remapAutosave(kvStorage, legacyId, id);
      } catch (error) {
        report.failed += 1;
        log.error(`could not bring "${set.metadata.name}" across from the earlier version:`, error);
      }
    }

    if (report.failed === 0) {
      record.complete = true;
      writeRecord(kvStorage, record);
    }
    return report;
  });
}

/** The old object store and the old localStorage key, read as they are. */
export function browserLegacySource(kvStorage: IKeyValueStorage = createLocalStorageWrapper()): LegacySource {
  const database = async (): Promise<IDBDatabase | null> => {
    try {
      return (await openSharedDatabase()).db ?? null;
    } catch {
      return null;
    }
  };

  return {
    async readSets(): Promise<unknown[]> {
      const byId = new Map<unknown, unknown>();

      const db = await database();
      if (db?.objectStoreNames.contains(CHARACTER_EDITOR_STORE_NAME)) {
        const store = db.transaction(CHARACTER_EDITOR_STORE_NAME, "readonly").objectStore(CHARACTER_EDITOR_STORE_NAME);
        for (const stored of (await promisifyRequest(store.getAll())) as { metadata?: { id?: unknown } }[]) {
          byId.set(stored?.metadata?.id, stored);
        }
      }

      // The old build wrote here only when IndexedDB would not open, so a
      // record in both places is the same set; the database copy wins.
      try {
        const fallback: unknown = JSON.parse(kvStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_FALLBACK) ?? "[]");
        if (Array.isArray(fallback)) {
          for (const stored of fallback as { metadata?: { id?: unknown } }[]) {
            if (!byId.has(stored?.metadata?.id)) byId.set(stored?.metadata?.id, stored);
          }
        }
      } catch {
        log.warn("the earlier version's localStorage copy of the library could not be read");
      }

      return [...byId.values()];
    },

    async rekeySnapshots(fromId: string, toId: string): Promise<void> {
      const db = await database();
      if (!db?.objectStoreNames.contains(CHARACTER_EDITOR_SNAPSHOTS_STORE)) return;

      const transaction = db.transaction(CHARACTER_EDITOR_SNAPSHOTS_STORE, "readwrite");
      // A cursor over the whole store rather than the by-character-set index:
      // a database the old build created on its own may not have the index,
      // and there are at most ten snapshots a set.
      const walk = transaction.objectStore(CHARACTER_EDITOR_SNAPSHOTS_STORE).openCursor();
      walk.onsuccess = () => {
        const cursor = walk.result;
        if (!cursor) return;
        const snapshot = cursor.value as { characterSetId?: string };
        if (snapshot.characterSetId === fromId) cursor.update({ ...snapshot, characterSetId: toId });
        cursor.continue();
      };
      await promisifyTransaction(transaction, "Snapshot adoption");
    },
  };
}

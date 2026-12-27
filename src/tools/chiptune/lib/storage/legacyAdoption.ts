/**
 * Adoption of songs saved before they became files
 *
 * Until the file store, the library kept its songs in the shared database's
 * own store, or in localStorage in a browser with no IndexedDB. The library
 * reads the file store now, so a returning user's songs are brought across
 * once.
 *
 * What the copy guarantees:
 *
 * - Nothing is taken away. The old records stay where they are.
 * - A song keeps its id. Whatever names it (a link, a snapshot, an unsaved
 *   session) finds the file, and nothing has to be rewritten. The built-in
 *   songs come across with the rest, pins and all.
 * - Each song is adopted once. What was adopted is recorded per id as it
 *   happens, so a run cut short goes on from there, and a song the user
 *   deletes afterwards does not come back.
 * - A song that is a file already is never written over, whatever the record
 *   says: the file is the one the user has been changing.
 * - One run at a time, across tabs where the browser has Web Locks.
 *
 * A record with no id or no name was never a song the library could list. It
 * is not adopted, and stays in the old store.
 *
 * @module tools/chiptune/lib/storage/legacyAdoption
 */

import { createLogger } from "@/core/lib/log";
import { openSharedDatabase } from "@/core/lib/storage/database";
import { createExclusiveRunner } from "@/core/lib/storage/exclusive";
import { promisifyRequest } from "@/core/lib/storage/idb";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { fromSerializedSong, type SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_STORAGE_KEY_FALLBACK, CHIPTUNE_STORAGE_KEY_VFS_ADOPTION, CHIPTUNE_STORE_NAME } from "@/tools/chiptune/lib/storage/keys";
import { createVfsSongStore } from "@/tools/chiptune/lib/storage/vfsSongs";

const log = createLogger("chiptune");

/** Where the songs of an earlier release are read from, as the records they are. Nothing is ever written there. */
export interface LegacySongSource {
  read(): Promise<unknown[]>;
}

export interface LegacyAdoptionOptions {
  fs: FileSystem;
  source: LegacySongSource;
  /** Holds the record of what was adopted. */
  kvStorage?: IKeyValueStorage;
}

export interface LegacyAdoptionReport {
  /** Songs brought across by this run. */
  adopted: number;
  /** Songs that could not be brought across this time; tried again on the next visit. */
  failed: number;
}

/** What has been adopted so far, as localStorage keeps it. */
interface AdoptionRecord {
  /** True once a run finished with nothing left to try again. */
  complete: boolean;
  adopted: string[];
}

const oneAtATime = createExclusiveRunner("retrostack-chiptune-vfs-adoption");

function readRecord(kvStorage: IKeyValueStorage): AdoptionRecord {
  try {
    const parsed = JSON.parse(kvStorage.getItem(CHIPTUNE_STORAGE_KEY_VFS_ADOPTION) ?? "null") as Partial<AdoptionRecord> | null;
    if (parsed) {
      const adopted = Array.isArray(parsed.adopted) ? parsed.adopted.filter((id): id is string => typeof id === "string") : [];
      return { complete: parsed.complete === true, adopted };
    }
  } catch {
    // Unreadable is treated as absent: a song that is a file already is found by its id and left alone.
  }
  return { complete: false, adopted: [] };
}

/** Kept if it can be. Without it the old store is read again on every visit, and a deleted song comes back. */
function writeRecord(kvStorage: IKeyValueStorage, record: AdoptionRecord): void {
  try {
    kvStorage.setItem(CHIPTUNE_STORAGE_KEY_VFS_ADOPTION, JSON.stringify(record));
  } catch (error) {
    log.warnOnce("adoption-record", "the record of which songs were brought into Files could not be kept:", error);
  }
}

/** A record the library could list: it has an id to be found by and a name to be shown under. */
function isStoredSong(value: unknown): value is SerializedSong {
  if (typeof value !== "object" || value === null) return false;
  const { metadata } = value as { metadata?: { id?: unknown; name?: unknown } | null };
  return typeof metadata === "object" && metadata !== null && typeof metadata.id === "string" && metadata.id.length > 0 && typeof metadata.name === "string";
}

const changedAt = (song: SerializedSong): number => (typeof song.metadata.updatedAt === "number" ? song.metadata.updatedAt : 0);

/**
 * Bring across every song an earlier release saved that has not been adopted
 * yet. Never throws for one song's sake: one that fails is counted, logged
 * and tried again on the next visit.
 */
export function adoptLegacySongs(options: LegacyAdoptionOptions): Promise<LegacyAdoptionReport> {
  const kvStorage = options.kvStorage ?? createLocalStorageWrapper();

  return oneAtATime(async () => {
    const report: LegacyAdoptionReport = { adopted: 0, failed: 0 };
    const record = readRecord(kvStorage);
    if (record.complete) return report;

    let legacy: SerializedSong[];
    try {
      legacy = (await options.source.read()).filter(isStoredSong);
    } catch (error) {
      log.error("the songs saved by an earlier version could not be read, and were not brought into Files this time:", error);
      return { adopted: 0, failed: 1 };
    }

    const store = createVfsSongStore(options.fs);
    const settled = new Set(record.adopted);

    // The oldest first, so the files are made in the order the songs were.
    for (const stored of [...legacy].sort((a, b) => changedAt(a) - changedAt(b))) {
      const { id } = stored.metadata;
      if (settled.has(id)) continue;
      try {
        if (!options.fs.statById(id)) {
          // With the fields a record older than them lacks, as every reader of the old store gave it.
          await store.save(fromSerializedSong(stored));
          report.adopted += 1;
        }
        record.adopted.push(id);
        settled.add(id);
      } catch (error) {
        report.failed += 1;
        log.error(`could not bring song "${id}" across from the earlier version:`, error);
      }
      writeRecord(kvStorage, record);
    }

    record.complete = report.failed === 0;
    writeRecord(kvStorage, record);
    return report;
  });
}

/** The shared database's store and the localStorage list, read as they are. */
export function browserLegacySource(kvStorage: IKeyValueStorage = createLocalStorageWrapper()): LegacySongSource {
  return {
    async read(): Promise<unknown[]> {
      const byId = new Map<string, SerializedSong>();

      const { db, reason, error } = await openSharedDatabase();
      // No IndexedDB is no old store. A database that would not open may hold one: say so, and try again next time.
      if (!db && reason !== "unavailable") throw new Error(error || "The shared database did not open.");
      if (db?.objectStoreNames.contains(CHIPTUNE_STORE_NAME)) {
        const store = db.transaction(CHIPTUNE_STORE_NAME, "readonly").objectStore(CHIPTUNE_STORE_NAME);
        for (const stored of ((await promisifyRequest(store.getAll())) as unknown[]).filter(isStoredSong)) byId.set(stored.metadata.id, stored);
      }

      // Written only while there was no database, so a song in both places
      // was last written to the database: its copy there is the one adopted.
      // Read and nothing more: an unreadable list is left exactly as it is.
      try {
        const local = JSON.parse(kvStorage.getItem(CHIPTUNE_STORAGE_KEY_FALLBACK) ?? "[]") as unknown;
        for (const stored of Array.isArray(local) ? local.filter(isStoredSong) : []) {
          if (!byId.has(stored.metadata.id)) byId.set(stored.metadata.id, stored);
        }
      } catch (cause) {
        log.warn("the songs an earlier version kept in localStorage could not be read:", cause);
      }

      return [...byId.values()];
    },
  };
}

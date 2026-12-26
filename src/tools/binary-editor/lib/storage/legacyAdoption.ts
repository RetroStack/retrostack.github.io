/**
 * Adoption of documents saved before they became files
 *
 * Until the file store, the library kept its documents in the shared
 * database's own store, or in localStorage in a browser with no IndexedDB. The
 * library reads the file store now, so a returning user's documents are
 * brought across once.
 *
 * What the copy guarantees:
 *
 * - Nothing is taken away. The old records stay where they are.
 * - A document keeps its id. Whatever names it (a link, a snapshot, an unsaved
 *   session, the recent list) finds the file, and nothing has to be rewritten.
 * - Each document is adopted once. What was adopted is recorded per id as it
 *   happens, so a run cut short goes on from there, and a document the user
 *   deletes afterwards does not come back.
 * - A document that is a file already is never written over, whatever the
 *   record says: the file is the one the user has been changing.
 * - One run at a time, across tabs where the browser has Web Locks.
 *
 * A record whose bytes cannot be decoded is not adopted and not tried again;
 * it stays in the old store.
 *
 * @module tools/binary-editor/lib/storage/legacyAdoption
 */

import { createLogger } from "@/core/lib/log";
import { openSharedDatabase } from "@/core/lib/storage/database";
import { createExclusiveRunner } from "@/core/lib/storage/exclusive";
import { promisifyRequest } from "@/core/lib/storage/idb";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { toEpochMs } from "@/core/lib/storage/timestamps";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION, BINARY_EDITOR_STORE_NAME } from "@/tools/binary-editor/lib/storage/keys";
import { LocalStorageBinaryDocumentStorage } from "@/tools/binary-editor/lib/storage/localStorageBinaryDocumentStorage";
import { DAMAGED_DOCUMENT, decodeStoredBytes } from "@/tools/binary-editor/lib/storage/storedBytes";
import { createVfsDocumentStore } from "@/tools/binary-editor/lib/storage/vfsDocuments";
import type { BinaryDocument, BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";

const log = createLogger("binary-editor");

/** One document of an earlier release, read in full only when it is adopted. */
export interface LegacyDocument {
  id: string;
  /** Epoch milliseconds: the oldest is adopted first, so the library keeps its order. */
  updatedAt: number;
  /** Rejects with `DAMAGED_DOCUMENT` for bytes that will not decode. */
  load(): Promise<BinaryDocument>;
}

/** Where the documents of an earlier release are read from. Nothing is ever written there. */
export interface LegacyDocumentSource {
  read(): Promise<LegacyDocument[]>;
}

export interface LegacyAdoptionOptions {
  fs: FileSystem;
  source: LegacyDocumentSource;
  /** Holds the record of what was adopted. */
  kvStorage?: IKeyValueStorage;
}

export interface LegacyAdoptionReport {
  /** Documents brought across by this run. */
  adopted: number;
  /** Documents that could not be brought across this time; tried again on the next visit. */
  failed: number;
}

/** What has been adopted so far, as localStorage keeps it. */
interface AdoptionRecord {
  /** True once a run finished with nothing left to try again. */
  complete: boolean;
  adopted: string[];
  /** Ids whose stored bytes would not decode. */
  damaged: string[];
}

const oneAtATime = createExclusiveRunner("retrostack-binary-editor-vfs-adoption");

function readRecord(kvStorage: IKeyValueStorage): AdoptionRecord {
  const ids = (value: unknown): string[] => (Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []);
  try {
    const parsed = JSON.parse(kvStorage.getItem(BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION) ?? "null") as Partial<AdoptionRecord> | null;
    if (parsed) return { complete: parsed.complete === true, adopted: ids(parsed.adopted), damaged: ids(parsed.damaged) };
  } catch {
    // Unreadable is treated as absent: a document that is a file already is found by its id and left alone.
  }
  return { complete: false, adopted: [], damaged: [] };
}

/**
 * Whether an id is a record that was not brought across because its bytes
 * would not decode. No file has it, so a link to it would say "not found"
 * where the truth is that the document is damaged.
 */
export function isDamagedLegacyDocument(id: string, kvStorage: IKeyValueStorage = createLocalStorageWrapper()): boolean {
  return readRecord(kvStorage).damaged.includes(id);
}

/** Kept if it can be. Without it the old store is read again on every visit, and a deleted document comes back. */
function writeRecord(kvStorage: IKeyValueStorage, record: AdoptionRecord): void {
  try {
    kvStorage.setItem(BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION, JSON.stringify(record));
  } catch (error) {
    log.warnOnce("adoption-record", "the record of which documents were brought into Files could not be kept:", error);
  }
}

/**
 * Bring across every document an earlier release saved that has not been
 * adopted yet. Never throws for one document's sake: one that fails is
 * counted, logged and tried again on the next visit.
 */
export function adoptLegacyBinaryDocuments(options: LegacyAdoptionOptions): Promise<LegacyAdoptionReport> {
  const kvStorage = options.kvStorage ?? createLocalStorageWrapper();

  return oneAtATime(async () => {
    const report: LegacyAdoptionReport = { adopted: 0, failed: 0 };
    const record = readRecord(kvStorage);
    if (record.complete) return report;

    let legacy: LegacyDocument[];
    try {
      legacy = await options.source.read();
    } catch (error) {
      log.error("the documents saved by an earlier version could not be read, and were not brought into Files this time:", error);
      return { adopted: 0, failed: 1 };
    }

    const store = createVfsDocumentStore(options.fs);
    const settled = new Set([...record.adopted, ...record.damaged]);

    for (const entry of [...legacy].sort((a, b) => a.updatedAt - b.updatedAt)) {
      if (settled.has(entry.id)) continue;
      try {
        if (!options.fs.statById(entry.id)) {
          await store.save(await entry.load());
          report.adopted += 1;
        }
        record.adopted.push(entry.id);
      } catch (error) {
        if (error instanceof Error && error.message === DAMAGED_DOCUMENT) {
          record.damaged.push(entry.id);
        } else {
          report.failed += 1;
          log.error(`could not bring document "${entry.id}" across from the earlier version:`, error);
        }
      }
      writeRecord(kvStorage, record);
    }

    record.complete = report.failed === 0;
    writeRecord(kvStorage, record);
    return report;
  });
}

/** A record as the shared database's store holds it. Older ones carry ISO-string dates. */
interface StoredDocument {
  id: string;
  name?: string;
  /** Base64 */
  data: unknown;
  metadata: Omit<Partial<BinaryDocumentMetadata>, "createdAt" | "updatedAt"> & { createdAt?: unknown; updatedAt?: unknown };
  regions?: BinaryDocument["regions"];
  bookmarks?: BinaryDocument["bookmarks"];
}

function isStoredDocument(value: unknown): value is StoredDocument {
  if (typeof value !== "object" || value === null) return false;
  const stored = value as Partial<StoredDocument>;
  return typeof stored.id === "string" && stored.id.length > 0 && typeof stored.metadata === "object" && stored.metadata !== null;
}

function fromStored(stored: StoredDocument): BinaryDocument {
  const data = decodeStoredBytes(stored.id, stored.data);
  const name = stored.name || stored.metadata.name || "Untitled";
  return {
    id: stored.id,
    name,
    data,
    metadata: {
      fileName: "",
      origin: "uploaded",
      ...stored.metadata,
      id: stored.id,
      name,
      fileSize: data.length,
      createdAt: toEpochMs(stored.metadata.createdAt),
      updatedAt: toEpochMs(stored.metadata.updatedAt ?? stored.metadata.createdAt),
    },
    regions: stored.regions ?? [],
    bookmarks: stored.bookmarks ?? [],
  };
}

/** The shared database's store and the localStorage copies, read as they are. */
export function browserLegacySource(kvStorage: IKeyValueStorage = createLocalStorageWrapper()): LegacyDocumentSource {
  return {
    async read(): Promise<LegacyDocument[]> {
      const byId = new Map<string, LegacyDocument>();

      const { db, reason, error } = await openSharedDatabase();
      // No IndexedDB is no old store. A database that would not open may hold one: say so, and try again next time.
      if (!db && reason !== "unavailable") throw new Error(error || "The shared database did not open.");
      if (db?.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
        const store = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly").objectStore(BINARY_EDITOR_STORE_NAME);
        for (const stored of ((await promisifyRequest(store.getAll())) as unknown[]).filter(isStoredDocument)) {
          byId.set(stored.id, {
            id: stored.id,
            updatedAt: toEpochMs(stored.metadata.updatedAt ?? stored.metadata.createdAt, 0),
            load: async () => fromStored(stored),
          });
        }
      }

      // Written only while there was no database, so a document in both places
      // was last written to the database: its copy there is the one adopted.
      try {
        const local = new LocalStorageBinaryDocumentStorage(kvStorage);
        for (const metadata of await local.getAllMetadata()) {
          if (byId.has(metadata.id)) continue;
          byId.set(metadata.id, {
            id: metadata.id,
            updatedAt: toEpochMs(metadata.updatedAt ?? metadata.createdAt, 0),
            load: async () => {
              const document = await local.getById(metadata.id);
              if (!document) throw new Error(`Document "${metadata.id}" is listed in localStorage and is not there.`);
              return document;
            },
          });
        }
      } catch (cause) {
        log.warn("the documents an earlier version kept in localStorage could not be read:", cause);
      }

      return [...byId.values()];
    },
  };
}

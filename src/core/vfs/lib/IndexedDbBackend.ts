/**
 * The IndexedDB backend
 *
 * Storage only. Every filesystem rule lives in `FileSystem`, so this file has
 * no opinion about read-only, locked names or paths - it puts records in a
 * transaction and gets them out again.
 *
 * Two choices are worth stating. Nodes are loaded whole, once, on open: the
 * record is small and fixed-size by design, and holding the graph in memory is
 * what lets listing and searching be synchronous. And a commit spans all three
 * stores in one transaction, so a file's node, payload and metadata can never
 * disagree about whether a write happened.
 *
 * @module core/vfs/lib/IndexedDbBackend
 */

import {
  closeSharedDatabase,
  isIndexedDBAvailable,
  openSharedDatabase,
} from "@/core/lib/storage/database";
import { VFS_STORES } from "@/core/lib/storage/keyGenerator";
import { isConnectionError, isCorruptionError, sharedDatabaseCorruption } from "@/core/lib/storage/corruption";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { VfsError, codeForDomException } from "@/core/vfs/lib/errors";
import type { VfsBackend, VfsCommitBatch } from "@/core/vfs/lib/backend";
import type { VfsContentRecord, VfsMetaRecord, VfsNodeRecord } from "@/core/vfs/lib/records";
import { errorMessage } from "@/core/lib/errors";

const ALL_VFS_STORES = [VFS_STORES.nodes, VFS_STORES.content, VFS_STORES.meta] as const;

const NO_STORAGE =
  "This browser has no usable storage for files. Private browsing and blocked site data both prevent it.";

export class IndexedDbBackend implements VfsBackend {
  async load(): Promise<VfsNodeRecord[]> {
    return this.guard(async (db) => {
      const transaction = db.transaction([VFS_STORES.nodes], "readonly");
      const records = (await promisifyRequest(
        transaction.objectStore(VFS_STORES.nodes).getAll(),
      )) as VfsNodeRecord[];
      return records;
    });
  }

  async readContent(id: string): Promise<VfsContentRecord | null> {
    return this.guard(async (db) => {
      const transaction = db.transaction([VFS_STORES.content], "readonly");
      const record = (await promisifyRequest(
        transaction.objectStore(VFS_STORES.content).get(id),
      )) as VfsContentRecord | undefined;
      return record ?? null;
    });
  }

  async readMeta(id: string): Promise<VfsMetaRecord | null> {
    return this.guard(async (db) => {
      const transaction = db.transaction([VFS_STORES.meta], "readonly");
      const record = (await promisifyRequest(transaction.objectStore(VFS_STORES.meta).get(id))) as
        VfsMetaRecord | undefined;
      return record ?? null;
    });
  }

  /**
   * Bulk metadata in one transaction.
   *
   * A library page rendering rich cards needs metadata for the visible page and
   * nothing else; issuing one transaction per card would be the slow path this
   * whole design exists to avoid.
   */
  async readMetaMany(ids: readonly string[]): Promise<Map<string, VfsMetaRecord>> {
    if (ids.length === 0) return new Map();
    return this.guard(async (db) => {
      const transaction = db.transaction([VFS_STORES.meta], "readonly");
      const store = transaction.objectStore(VFS_STORES.meta);
      const found = await Promise.all(
        ids.map((id) => promisifyRequest(store.get(id)) as Promise<VfsMetaRecord | undefined>),
      );

      const out = new Map<string, VfsMetaRecord>();
      found.forEach((record, index) => {
        if (record) out.set(ids[index], record);
      });
      return out;
    });
  }

  async readContentMany(ids: readonly string[]): Promise<Map<string, VfsContentRecord>> {
    if (ids.length === 0) return new Map();
    return this.guard(async (db) => {
      const transaction = db.transaction([VFS_STORES.content], "readonly");
      const store = transaction.objectStore(VFS_STORES.content);
      const found = await Promise.all(
        ids.map((id) => promisifyRequest(store.get(id)) as Promise<VfsContentRecord | undefined>),
      );

      const out = new Map<string, VfsContentRecord>();
      found.forEach((record, index) => {
        if (record) out.set(ids[index], record);
      });
      return out;
    });
  }

  async commit(batch: VfsCommitBatch): Promise<void> {
    if (batch.puts.length === 0 && batch.deletes.length === 0) return;
    return this.guard(async (db) => {
      const transaction = db.transaction(ALL_VFS_STORES, "readwrite");
      const nodes = transaction.objectStore(VFS_STORES.nodes);
      const content = transaction.objectStore(VFS_STORES.content);
      const meta = transaction.objectStore(VFS_STORES.meta);

      // Deletes first: a batch that removes a node and writes another with the
      // same name must not collide on the unique [parentId, nameKey] index.
      for (const id of batch.deletes) {
        nodes.delete(id);
        content.delete(id);
        meta.delete(id);
      }
      for (const put of batch.puts) {
        nodes.put(put.record);
        if (put.content) content.put(put.content);
        const next = put.meta;
        if (next && put.keepNotes) {
          // Read and write inside this transaction, so a note saved by another
          // tab a moment ago is merged rather than overwritten.
          const stored = meta.get(next.id);
          stored.onsuccess = () => {
            const notes = (stored.result as VfsMetaRecord | undefined)?.notes ?? [];
            meta.put({ ...next, notes });
          };
        } else if (next) {
          meta.put(next);
        }
      }

      await promisifyTransaction(transaction, "Save");
    });
  }

  async clear(): Promise<void> {
    return this.guard(async (db) => {
      const transaction = db.transaction(ALL_VFS_STORES, "readwrite");
      for (const name of ALL_VFS_STORES) transaction.objectStore(name).clear();
      await promisifyTransaction(transaction, "Clear");
    });
  }

  private async open(): Promise<IDBDatabase> {
    if (!isIndexedDBAvailable()) throw new VfsError("UNAVAILABLE", NO_STORAGE);

    const { db, success, error, reason } = await openSharedDatabase();
    if (!success || !db) {
      // "outdated" is BLOCKED too: the store is sound and this tab cannot
      // use it until the user acts, and the message says which act.
      const code =
        reason === "unavailable" ? "UNAVAILABLE" : reason === "blocked" || reason === "outdated" ? "BLOCKED" : "IO";
      // Each reason arrives with its own remedy, so callers show the message
      // as it is. A page that adds a hint of its own gets one of them wrong.
      throw new VfsError(
        code,
        reason === "unavailable" ? NO_STORAGE : (error ?? "The file store could not be opened."),
      );
    }
    return db;
  }

  /**
   * Run one operation on the shared connection, translate a storage failure
   * once, and report corruption to the shared manager on the way past.
   *
   * The manager drives the recovery dialog, so it must hear about a corrupt
   * database exactly once per failure rather than once per translated error.
   *
   * A failure that may only mean the connection was closed under the page is
   * tried once more on a fresh one. That is safe for a save too: a transaction
   * lands whole or not at all, and writing the same records twice changes
   * nothing.
   */
  private async guard<T>(operation: (db: IDBDatabase) => Promise<T>): Promise<T> {
    try {
      return await operation(await this.open());
    } catch (first) {
      let error = first;
      if (isConnectionError(first)) {
        console.warn(`[vfs] reopening the file store after ${first instanceof Error ? first.name : "a failure"}`);
        closeSharedDatabase();
        try {
          return await operation(await this.open());
        } catch (second) {
          error = second;
        }
      }

      if (error instanceof VfsError) throw error;
      const code = codeForDomException(error);
      // A name already taken, a full disk and a missing record are answers,
      // not damage. Flagging them opened a recovery dialog whose only button
      // deletes data, over a store with nothing wrong with it.
      if (code === "IO" && isCorruptionError(error)) {
        console.error(
          "[vfs] treated as corruption:",
          error instanceof Error ? `${error.name}: ${error.message}` : error,
        );
        sharedDatabaseCorruption.setCorrupted(
          errorMessage(error, "The file store appears to be damaged."),
          "files",
        );
      }
      throw new VfsError(
        code,
        errorMessage(error, "The file store rejected the operation."),
        undefined,
        error,
      );
    }
  }
}

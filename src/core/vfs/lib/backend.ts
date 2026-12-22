/**
 * The persistence port
 *
 * Every filesystem rule - read-only, locked, duplicate names, cycles, paths -
 * lives in `FileSystem`, which is written once against this interface. A
 * backend only has to store and return records atomically.
 *
 * That split is deliberate. Two implementations of the *whole* filesystem would
 * be two places for the semantics to drift; two implementations of a
 * four-method port cannot drift on anything that matters, and the conformance
 * suite then proves the storage behaves rather than re-proving the rules.
 *
 * @module core/vfs/lib/backend
 */

import type { VfsContentRecord, VfsMetaRecord, VfsNodeRecord } from "@/core/vfs/lib/records";

/** One node's full state, as it is written. */
export interface VfsPut {
  record: VfsNodeRecord;
  /** Omitted when only the record changed - a rename, a lock, a pin. */
  content?: VfsContentRecord;
  meta?: VfsMetaRecord;
  /**
   * `meta` was written by a caller that could not know the node's notes: the
   * commit keeps the notes already stored and ignores `meta.notes`.
   */
  keepNotes?: boolean;
}

/**
 * One atomic unit of change.
 *
 * Deletes carry every id in the removed subtree, so a recursive delete either
 * happens completely or not at all.
 */
export interface VfsCommitBatch {
  puts: VfsPut[];
  deletes: string[];
}

export interface VfsBackend {
  /** Open, and hand back every node record. Metadata only - never content. */
  load(): Promise<VfsNodeRecord[]>;

  readContent(id: string): Promise<VfsContentRecord | null>;

  readMeta(id: string): Promise<VfsMetaRecord | null>;

  /** Bulk metadata for one visible page, in a single transaction. */
  readMetaMany(ids: readonly string[]): Promise<Map<string, VfsMetaRecord>>;

  /**
   * Bulk content, in a single transaction.
   *
   * For a caller that genuinely needs every payload - a library whose cards
   * draw a preview from the bytes. One transaction rather than one per file,
   * which at a hundred built-ins is the difference between a list and a stall.
   */
  readContentMany(ids: readonly string[]): Promise<Map<string, VfsContentRecord>>;

  /** Apply a batch atomically, or reject having applied none of it. */
  commit(batch: VfsCommitBatch): Promise<void>;

  /**
   * Drop everything. Behind `FileSystem.clear()`, which only tests call: the
   * corruption reset deletes the stores themselves (`resetFileSystem`).
   */
  clear(): Promise<void>;
}

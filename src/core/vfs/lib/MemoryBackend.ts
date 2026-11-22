/**
 * The in-memory backend
 *
 * A first-class implementation, not a test double: it is what every hook and
 * adapter is injected with under test, and what the conformance suite runs
 * alongside IndexedDB to prove the two agree.
 *
 * It clones on the way in and on the way out, because IndexedDB does - a caller
 * that mutated an array it had written would see the change reflected here but
 * not in the browser, and that difference would only surface in production.
 *
 * @module core/vfs/lib/MemoryBackend
 */

import type { VfsBackend, VfsCommitBatch } from "@/core/vfs/lib/backend";
import { ROOT_ID } from "@/core/vfs/lib/records";
import type { VfsContentRecord, VfsMetaRecord, VfsNodeRecord } from "@/core/vfs/lib/records";

/** Deep copy through the structured clone algorithm, as storage would. */
function copy<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryBackend implements VfsBackend {
  private nodes = new Map<string, VfsNodeRecord>();
  private content = new Map<string, VfsContentRecord>();
  private meta = new Map<string, VfsMetaRecord>();

  /** Set to make the next commit reject, so callers' failure paths are testable. */
  failNextCommit: Error | null = null;

  async load(): Promise<VfsNodeRecord[]> {
    return [...this.nodes.values()].map(copy);
  }

  async readContent(id: string): Promise<VfsContentRecord | null> {
    const found = this.content.get(id);
    return found ? copy(found) : null;
  }

  async readMeta(id: string): Promise<VfsMetaRecord | null> {
    const found = this.meta.get(id);
    return found ? copy(found) : null;
  }

  async readMetaMany(ids: readonly string[]): Promise<Map<string, VfsMetaRecord>> {
    const out = new Map<string, VfsMetaRecord>();
    for (const id of ids) {
      const found = this.meta.get(id);
      if (found) out.set(id, copy(found));
    }
    return out;
  }

  async readContentMany(ids: readonly string[]): Promise<Map<string, VfsContentRecord>> {
    const out = new Map<string, VfsContentRecord>();
    for (const id of ids) {
      const found = this.content.get(id);
      if (found) out.set(id, copy(found));
    }
    return out;
  }

  async commit(batch: VfsCommitBatch): Promise<void> {
    if (this.failNextCommit) {
      const error = this.failNextCommit;
      this.failNextCommit = null;
      throw error;
    }

    // Staged first, then applied, so a clone failure part-way through cannot
    // leave the store holding half a batch - which is what atomic means here.
    const staged = batch.puts.map((put) => ({
      record: copy(put.record),
      content: put.content ? copy(put.content) : undefined,
      meta: put.meta
        ? copy(
            put.keepNotes
              ? { ...put.meta, notes: this.meta.get(put.record.id)?.notes ?? [] }
              : put.meta,
          )
        : undefined,
    }));

    // The same rule IndexedDB's unique [parentId, nameKey] index enforces, so
    // a clash is found by this backend's tests and not first in a browser.
    const deleted = new Set(batch.deletes);
    const written = new Map(staged.map((put) => [put.record.id, put.record] as const));
    const taken = new Map<string, string>();
    for (const record of [...this.nodes.values()].filter((node) => !deleted.has(node.id) && !written.has(node.id))) {
      taken.set(`${record.parentId}\u0000${record.nameKey}`, record.id);
    }
    for (const record of written.values()) {
      const key = `${record.parentId}\u0000${record.nameKey}`;
      if (taken.has(key) && record.id !== ROOT_ID) {
        throw new DOMException(`"${record.name}" is already taken in that folder.`, "ConstraintError");
      }
      taken.set(key, record.id);
    }

    for (const id of batch.deletes) {
      this.nodes.delete(id);
      this.content.delete(id);
      this.meta.delete(id);
    }
    for (const put of staged) {
      this.nodes.set(put.record.id, put.record);
      if (put.content) this.content.set(put.record.id, put.content);
      if (put.meta) this.meta.set(put.record.id, put.meta);
    }
  }

  async clear(): Promise<void> {
    this.nodes.clear();
    this.content.clear();
    this.meta.clear();
  }
}

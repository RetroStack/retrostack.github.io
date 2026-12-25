/**
 * The synchronous write journal
 *
 * IndexedDB has no synchronous write, and the app needs one: the IDE flushes
 * its editor buffer on `pagehide`, because closing the tab inside the debounce
 * window used to discard the last edits. Rather than push that problem back
 * onto every tool, the filesystem absorbs it.
 *
 * Every write lands here first, synchronously, in localStorage. The IndexedDB
 * commit follows asynchronously and drops the entry when it lands. A tab killed
 * in between comes back with the write still recorded, and `initialize()`
 * replays whatever it finds. A tool cannot tell the difference and does not
 * have to choose.
 *
 * Each tab keeps its journal under a key of its own. With one shared key, every
 * tab wrote out only the entries it held, so the second tab's first save erased
 * the first tab's record of a write that had not landed. A start takes over
 * every journal it finds - a closed tab's, and the single key earlier releases
 * used - and keeps the entries under its own key until they land.
 *
 * The one honest limit is size. localStorage is roughly 5 MB of strings, and
 * bytes have to be base64-encoded to live there at all (+33%), so a 16 MB ROM
 * cannot be journaled. Entries above the per-entry ceiling are committed
 * asynchronously without a journal record - not crash-safe inside that window,
 * and said so plainly here rather than hidden behind an API flag. Every payload
 * that motivated the journal (assembly and GAL source, schematics, songs,
 * character ROMs) is kilobytes.
 *
 * @module core/vfs/lib/journal
 */

import { createLogger } from "@/core/lib/log";
import { base64ToBinary, binaryToBase64 } from "@/core/lib/rom/codec";
import type { IEnumerableKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import {
  VFS_JOURNAL_MAX_ENTRY_BYTES,
  VFS_JOURNAL_MAX_TOTAL_BYTES,
  VFS_STORAGE_KEY_JOURNAL,
  VFS_STORAGE_KEY_JOURNAL_SEQ,
} from "@/core/vfs/lib/keys";
import type {
  VfsContentRecord,
  VfsMetaRecord,
  VfsNodeRecord,
} from "@/core/vfs/lib/records";
import { newId } from "@/core/lib/id";

const log = createLogger("vfs");

/** A payload as it survives in localStorage: bytes become base64. */
export type SerializedPayload =
  | { encoding: "bytes"; base64: string }
  | { encoding: "text"; text: string }
  | { encoding: "json"; json: unknown };

/**
 * One pending change.
 *
 * A `put` carries the whole record, because replay has to be able to recreate
 * the node without consulting anything else. Content and meta are optional: a
 * rename or a lock toggle changes the record alone.
 */
export type VfsJournalEntry =
  | {
      kind: "put";
      seq: number;
      id: string;
      record: VfsNodeRecord;
      payload?: SerializedPayload;
      meta?: VfsMetaRecord;
      /** See `VfsPut.keepNotes`: a replay must keep the stored notes too. */
      keepNotes?: boolean;
    }
  | { kind: "delete"; seq: number; id: string; ids: string[] };

/** Turn a live payload into its journal form. */
export function serializePayload(payload: {
  encoding: "bytes" | "text" | "json";
  data: unknown;
}): SerializedPayload {
  switch (payload.encoding) {
    case "bytes":
      return { encoding: "bytes", base64: binaryToBase64(payload.data as Uint8Array) };
    case "text":
      return { encoding: "text", text: payload.data as string };
    default:
      return { encoding: "json", json: payload.data };
  }
}

/**
 * Whether a payload is too large to journal, told from its size alone.
 *
 * A floor under what the entry will measure: base64 makes four characters of
 * every three bytes, and text is at least its own length. JSON has no bound
 * that is cheaper than encoding it, so it is never refused here; `put` still
 * measures every entry it is given.
 */
export function isTooLargeToJournal(payload: { encoding: "bytes" | "text" | "json"; data: unknown }): boolean {
  const floor =
    payload.encoding === "bytes"
      ? Math.ceil((payload.data as Uint8Array).byteLength / 3) * 4
      : payload.encoding === "text"
        ? (payload.data as string).length
        : 0;
  return floor > VFS_JOURNAL_MAX_ENTRY_BYTES;
}

/** Turn a journal payload back into a content record. */
export function deserializePayload(id: string, payload: SerializedPayload): VfsContentRecord {
  switch (payload.encoding) {
    case "bytes":
      return { id, encoding: "bytes", data: base64ToBinary(payload.base64) };
    case "text":
      return { id, encoding: "text", data: payload.text };
    default:
      return { id, encoding: "json", data: payload.json };
  }
}

/**
 * Every journal in storage: one per tab, and the single key earlier releases
 * shared. A reset of the file store removes them all.
 */
export function journalKeys(storage: IEnumerableKeyValueStorage = createLocalStorageWrapper()): string[] {
  return storage
    .keys()
    .filter((key) => key === VFS_STORAGE_KEY_JOURNAL || key.startsWith(`${VFS_STORAGE_KEY_JOURNAL}:`))
    .sort();
}

/**
 * The pending-write log.
 *
 * Coalesced by node id: only the latest state of a node needs replaying, so a
 * document saved twenty times while the commit queue drains occupies one entry
 * rather than twenty.
 */
export class VfsJournal {
  private entries = new Map<string, VfsJournalEntry>();
  private seq = 0;
  private loaded = false;
  private readonly key: string;

  /**
   * @param tabId Names this tab's journal. New on every page load: a reload
   * recovers its own earlier journal the way it recovers any other tab's, so
   * the id has no need to survive one, and a duplicated tab cannot inherit it.
   */
  constructor(
    private readonly storage: IEnumerableKeyValueStorage = createLocalStorageWrapper(),
    tabId: string = newId(),
  ) {
    this.key = `${VFS_STORAGE_KEY_JOURNAL}:${tabId}`;
  }

  /**
   * Read whatever earlier sessions left behind, in this tab or any other, and
   * take it over.
   *
   * A journal that will not parse is discarded rather than throwing: it is a
   * crash-recovery aid, and refusing to open the filesystem because the aid is
   * damaged would turn a small loss into a total one.
   *
   * A tab that is still open has its journal taken over as well. Its write is
   * then committed twice with the same record, which changes nothing, and it
   * writes its own journal out again at its next change.
   */
  load(): VfsJournalEntry[] {
    this.loaded = true;
    this.entries.clear();
    this.seq = readSeq(this.storage);

    const found: VfsJournalEntry[] = [];
    for (const key of journalKeys(this.storage)) {
      found.push(...this.read(key));
      this.storage.removeItem(key);
    }

    for (const entry of found) {
      this.seq += 1;
      if (entry.kind === "delete") {
        this.entries.set(`delete:${entry.id}:${this.seq}`, { ...entry, seq: this.seq });
        continue;
      }
      // Two tabs may each hold a write to one file. Newest wins, as it does
      // against the stored record.
      const held = this.entries.get(entry.id);
      if (held?.kind === "put" && held.record.updatedAt > entry.record.updatedAt) continue;
      this.entries.set(entry.id, { ...entry, seq: this.seq });
    }

    if (this.entries.size > 0) this.flush();
    return this.pending();
  }

  /** One journal's entries, oldest first. Empty when it cannot be read. */
  private read(key: string): VfsJournalEntry[] {
    const raw = this.storage.getItem(key);
    if (!raw) return [];

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      log.warn("discarding an unreadable write journal");
      return [];
    }

    // Writes that will not be replayed: said, with the key and how many.
    if (!Array.isArray(parsed)) {
      log.warn(`discarding the write journal "${key}": it is not a list of writes`);
      return [];
    }
    const entries = parsed.filter(isJournalEntry);
    if (entries.length < parsed.length) {
      log.warn(`dropped ${parsed.length - entries.length} of ${parsed.length} entries of the write journal "${key}" that are not writes`);
    }
    return entries.sort((a, b) => a.seq - b.seq);
  }

  /** Pending entries in the order they were written. */
  pending(): VfsJournalEntry[] {
    return [...this.entries.values()].sort((a, b) => a.seq - b.seq);
  }

  /** How many entries are waiting. */
  get size(): number {
    return this.entries.size;
  }

  /**
   * Record a write and return its entry, for `settle` once the commit lands.
   * Returns null when the payload was too large to journal, so the caller knows
   * the write is live but not crash-safe.
   *
   * Never throws: a full or unavailable localStorage must not fail a write that
   * IndexedDB is perfectly able to accept.
   */
  put(
    record: VfsNodeRecord,
    payload?: SerializedPayload,
    meta?: VfsMetaRecord,
    keepNotes?: boolean,
  ): VfsJournalEntry | null {
    this.ensureLoaded();
    this.seq += 1;
    const entry: VfsJournalEntry = {
      kind: "put",
      seq: this.seq,
      id: record.id,
      record,
      payload,
      meta,
      ...(keepNotes ? { keepNotes } : {}),
    };

    if (measure(entry) > VFS_JOURNAL_MAX_ENTRY_BYTES) {
      // Too big to promise crash-safety for. Drop any stale entry for this node
      // so a replay cannot resurrect an older version of a file we are about to
      // overwrite.
      this.entries.delete(record.id);
      this.flush();
      return null;
    }

    this.entries.set(record.id, entry);
    this.evictToBudget(record.id);
    this.flush();
    return entry;
  }

  /**
   * Take a write that is too large to journal: what `put` does with such an
   * entry, for a caller that could tell from the payload's size and so never
   * built one. The node's stale entry goes, so that a replay cannot bring an
   * older version back over the file about to be written.
   */
  skip(id: string): null {
    this.ensureLoaded();
    this.entries.delete(id);
    this.flush();
    return null;
  }

  /** Record a delete, including every descendant removed with it. */
  delete(ids: string[]): VfsJournalEntry | null {
    this.ensureLoaded();
    if (ids.length === 0) return null;
    this.seq += 1;

    // A pending write for a node being deleted is moot; dropping it also keeps
    // the journal from growing across a create-then-delete cycle.
    for (const id of ids) this.entries.delete(id);

    const entry: VfsJournalEntry = { kind: "delete", seq: this.seq, id: ids[0], ids };
    this.entries.set(`delete:${ids[0]}:${this.seq}`, entry);
    this.flush();
    return entry;
  }

  /**
   * Drop entries whose IndexedDB commit has landed.
   *
   * Matched by sequence number, so an entry replaced by a newer write to the
   * same node stays until that newer write lands.
   */
  settle(entries: readonly VfsJournalEntry[]): void {
    let changed = false;
    for (const [key, entry] of this.entries) {
      if (entries.some((settled) => settled.seq === entry.seq)) {
        this.entries.delete(key);
        changed = true;
      }
    }
    if (changed) this.flush();
  }

  /**
   * Forget everything: this tab's entries, and the journals the other tabs
   * keep under their own keys. For `FileSystem.clear()`, which empties the
   * store that those entries would otherwise be replayed into when it reopens.
   */
  reset(): void {
    this.entries.clear();
    for (const key of journalKeys(this.storage)) this.storage.removeItem(key);
  }

  private ensureLoaded(): void {
    if (!this.loaded) this.load();
  }

  /**
   * Keep the whole journal inside its budget, evicting oldest first.
   *
   * The entry just written is never the one evicted - it is the one the caller
   * is relying on.
   */
  private evictToBudget(protectedId: string): void {
    let total = 0;
    for (const entry of this.entries.values()) total += measure(entry);
    if (total <= VFS_JOURNAL_MAX_TOTAL_BYTES) return;

    const oldestFirst = [...this.entries.entries()].sort((a, b) => a[1].seq - b[1].seq);
    let evicted = 0;
    for (const [key, entry] of oldestFirst) {
      if (total <= VFS_JOURNAL_MAX_TOTAL_BYTES) break;
      if (entry.id === protectedId) continue;
      total -= measure(entry);
      this.entries.delete(key);
      evicted += 1;
    }
    // Still on their way to the database, but no longer replayed if the tab dies first.
    if (evicted > 0) {
      log.warn(
        `the write journal is over its budget: evicted ${evicted} pending ${evicted === 1 ? "write" : "writes"}, ${this.entries.size} left; those are not crash-safe until they land`,
      );
    }
  }

  /**
   * Write the journal out.
   *
   * Swallows a storage failure deliberately, and this is the one place in the
   * codebase where that is right: the journal is a redundant safety net over a
   * write IndexedDB is still going to receive. Failing the user's save because
   * the net could not be spread would make the situation worse, not better.
   */
  private flush(): void {
    try {
      // No empty journal is left behind: each would be one more key for every
      // later start to read and remove.
      if (this.entries.size === 0) this.storage.removeItem(this.key);
      else this.storage.setItem(this.key, JSON.stringify(this.pending()));
      this.storage.setItem(VFS_STORAGE_KEY_JOURNAL_SEQ, String(this.seq));
    } catch {
      log.warn("could not record a write in the journal; the commit still proceeds");
    }
  }
}

function readSeq(storage: IEnumerableKeyValueStorage): number {
  const raw = storage.getItem(VFS_STORAGE_KEY_JOURNAL_SEQ);
  const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/** Rough byte cost of an entry once stringified. */
function measure(entry: VfsJournalEntry): number {
  try {
    return JSON.stringify(entry).length;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

function isJournalEntry(value: unknown): value is VfsJournalEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<VfsJournalEntry>;
  if (typeof entry.seq !== "number" || typeof entry.id !== "string") return false;
  if (entry.kind === "put") {
    return typeof (entry as { record?: unknown }).record === "object";
  }
  if (entry.kind === "delete") {
    return Array.isArray((entry as { ids?: unknown }).ids);
  }
  return false;
}

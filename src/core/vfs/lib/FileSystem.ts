/**
 * The filesystem
 *
 * Every rule lives here, once, against the `VfsBackend` port - so the
 * IndexedDB and in-memory filesystems cannot disagree about what read-only
 * means or when a name collides.
 *
 * Three things shape the implementation:
 *
 * 1. **Reads are synchronous.** They are answered from the in-memory index, so
 *    listing and searching cost no round trip and no list surface needs a
 *    loading state. Only content and bulky metadata are async.
 * 2. **Writes are journaled first.** `writeFileSync` returns before the commit
 *    and is safe to call from a `pagehide` handler; the commit follows and the
 *    journal entry is dropped when it lands. Reads see pending writes, so a
 *    tool that writes and immediately reads always gets its own data.
 * 3. **Commits are serialised.** One queue, so two saves of the same file land
 *    in the order they were made.
 *
 * @module core/vfs/lib/FileSystem
 */

import { VfsError, codeForDomException, isVfsError } from "@/core/vfs/lib/errors";
import { VfsIndex } from "@/core/vfs/lib/VfsIndex";
import { isVfsChannelMessage, type VfsChannel } from "@/core/vfs/lib/channel";
import { VfsJournal, deserializePayload, isTooLargeToJournal, serializePayload } from "@/core/vfs/lib/journal";
import type { VfsJournalEntry } from "@/core/vfs/lib/journal";
import type { VfsBackend, VfsCommitBatch, VfsPut } from "@/core/vfs/lib/backend";
import { requestPersistence } from "@/core/vfs/lib/persistence";
import {
  NO_PARENT,
  ROOT_ID,
  assertValidFacets,
  createRootRecord,
  type VfsContentRecord,
  type VfsMetaRecord,
  type VfsNodeRecord,
  toNode,
  withName,
} from "@/core/vfs/lib/records";
import {
  assertValidName,
  basenameOf,
  foldKey,
  freeFileName,
  joinPath,
  normalizePath,
  parentOf,
  ROOT_PATH,
  stripExtension,
} from "@/core/vfs/lib/path";
import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import type {
  VfsChangeEvent,
  VfsChangeListener,
  VfsCreateFolderOptions,
  VfsFacets,
  VfsFile,
  VfsFileNode,
  VfsListOptions,
  VfsMeta,
  VfsNode,
  VfsPayload,
  VfsSearchQuery,
  VfsSearchResult,
  VfsSeedEntry,
  VfsSeedOptions,
  VfsSeedReport,
  VfsSpaceReport,
  VfsUserMetaPatch,
  VfsWriteOptions,
} from "@/core/vfs/lib/types";
import { newId } from "@/core/lib/id";
import { errorMessage } from "@/core/lib/errors";

/** A bundled file's identity: its type and its `builtinKey`. Types keep their own keys. */
const builtinId = (typeId: string, builtinKey: string) => `${typeId}\u0000${builtinKey}`;

/** Injected so tests can pin timestamps instead of racing the clock. */
export interface FileSystemOptions {
  journal?: VfsJournal;
  /** The line to this browser's other tabs. None by default, so a test stays alone. */
  channel?: VfsChannel | null;
  now?: () => number;
  newId?: () => string;
  /**
   * False for a store that is gone with the tab: the one a browser with no
   * IndexedDB is given. True by default, which is also what a test's own
   * in-memory store says of itself: it stands in for the lasting one.
   */
  persistent?: boolean;
  /** Asks the browser to keep the site's storage. Injected by tests; see `persistence.ts`. */
  requestPersistence?: () => Promise<unknown>;
}

const EMPTY_META: VfsMeta = { meta: {}, notes: [] };

export class FileSystem {
  private readonly index = new VfsIndex();
  private readonly journal: VfsJournal;
  private readonly channel: VfsChannel | null;
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly listeners = new Set<VfsChangeListener>();

  /** Whether what is written here outlasts the tab. A page that shows files says so when it does not. */
  readonly persistent: boolean;

  private readonly requestPersistence: () => Promise<unknown>;
  /** Whether this session has asked the browser to keep the storage. */
  private askedToBeKept = false;

  /** Stops hearing the other tabs; set while the filesystem is open on a channel. */
  private stopListening: (() => void) | null = null;

  /** Written but not yet committed. Reads consult these first. */
  private pendingContent = new Map<string, VfsContentRecord>();
  private pendingMeta = new Map<string, VfsMetaRecord>();
  /** Pending metadata written without knowing the notes; they are still the stored ones. */
  private pendingKeepsNotes = new Set<string>();

  /**
   * Serialises commits, so two saves of one file land in order. Never rejects:
   * one failed commit must not fail every commit queued behind it.
   */
  private queue: Promise<void> = Promise.resolve();
  /** Commits queued by the synchronous step `collect` is running, if any. */
  private collecting: Promise<void>[] | null = null;
  private ready = false;

  constructor(
    private readonly backend: VfsBackend,
    options: FileSystemOptions = {},
  ) {
    this.journal = options.journal ?? new VfsJournal();
    this.channel = options.channel ?? null;
    this.now = options.now ?? (() => Date.now());
    this.newId = options.newId ?? (newId);
    this.persistent = options.persistent ?? true;
    this.requestPersistence = options.requestPersistence ?? requestPersistence;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Open the backend, build the index, and reconcile anything a previous
   * session left in the journal.
   */
  async initialize(): Promise<void> {
    if (this.ready) return;

    const records = await this.run(() => this.backend.load());
    this.index.rebuild(records);

    if (!this.index.getRecord(ROOT_ID)) {
      const root = createRootRecord(this.now());
      this.index.upsert(root);
      await this.run(() => this.backend.commit({ puts: [{ record: root }], deletes: [] }));
    }

    await this.replayJournal();
    this.adoptOrphans();
    this.ready = true;
    this.stopListening = this.channel?.listen((message) => this.applyFromOtherTab(message)) ?? null;
  }

  /**
   * Take in what another tab committed, so this tab stops answering from the
   * copy it loaded when it opened.
   *
   * Removals first, as in a commit: a batch may delete one node and give its
   * name to another. A record older than the one held here is skipped; this
   * tab has since written that file itself, and its own write is the newer.
   */
  private applyFromOtherTab(message: unknown): void {
    if (!isVfsChannelMessage(message)) return;

    const gone = new Set(message.deletes);
    const removed = message.deletes.flatMap((id) => {
      const record = this.index.getRecord(id);
      if (!record) return [];
      return [{ id, kind: record.kind, parentId: record.parentId, path: this.index.pathOf(id) ?? "/" }];
    });
    // What this tab holds in a deleted folder and the other tab did not delete
    // with it: a write of ours that has not landed, which it never heard of.
    const left = removed.flatMap(({ id }) =>
      [...this.index.childIds(id)].filter((child) => !gone.has(child)).map((child) => ({ id: child, fromPath: this.index.pathOf(child) })),
    );
    for (const { id } of removed) {
      this.index.remove(id);
      this.pendingContent.delete(id);
      this.pendingMeta.delete(id);
    }
    for (const { id, fromPath } of left) {
      const record = this.index.getRecord(id);
      if (record) this.adopt(record, fromPath ?? undefined);
    }
    // One announcement for a folder and what was in it, as `remove` makes.
    for (const { id, kind, parentId, path } of removed) {
      if (!gone.has(parentId)) this.emit({ type: "removed", id, path, kind });
    }

    for (const record of message.puts) {
      const held = this.index.getRecord(record.id);
      if (held && held.updatedAt > record.updatedAt) continue;

      // The name it arrives under may be held here by a node of this tab's that
      // has not landed: the store let the other tab's through, so ours is not
      // in it. Both stay within reach only if ours takes another name; left as
      // it was, the name led to the other tab's file and ours was acted on by
      // a path that was no longer its own.
      const holderId = this.index.childIdByName(record.parentId, record.name);
      const holder = holderId !== undefined && holderId !== record.id ? this.index.getRecord(holderId) : undefined;
      if (holder && this.hasUnlanded(holder.id)) {
        const moved = { ...this.recoveredRecord(holder), updatedAt: this.now() };
        this.stage({ record: moved }, "updated", this.index.pathOf(holder.id) ?? undefined).catch(() => {});
      }

      const fromPath = held ? this.index.pathOf(record.id) : null;
      this.index.upsert(record);
      const path = this.index.pathOf(record.id) ?? "/";
      if (!held) this.emit({ type: "created", id: record.id, path, kind: record.kind });
      else if (fromPath !== null && fromPath !== path) {
        this.emit({ type: "moved", id: record.id, path, fromPath, kind: record.kind });
      } else this.emit({ type: "updated", id: record.id, path, kind: record.kind });
    }
  }

  /**
   * Apply whatever the last session did not manage to commit.
   *
   * Newest wins: an entry older than the record already stored is a write that
   * did land, and replaying it would undo whatever came after.
   */
  private async replayJournal(): Promise<void> {
    for (const entry of this.journal.load()) {
      try {
        if (entry.kind === "delete") {
          for (const id of entry.ids) this.index.remove(id);
          await this.enqueue({ puts: [], deletes: entry.ids }, entry, entry.id);
          continue;
        }

        const existing = this.index.getRecord(entry.record.id);
        if (existing && existing.updatedAt > entry.record.updatedAt) {
          this.journal.settle([entry]);
          continue;
        }

        const put: VfsPut = { record: entry.record };
        if (entry.payload) put.content = deserializePayload(entry.record.id, entry.payload);
        if (entry.meta) put.meta = entry.meta;
        if (entry.keepNotes) put.keepNotes = true;
        await this.replayPut(put, existing ? "updated" : "created");
      } catch {
        // One entry at a time, so one that will not commit - the disk is still
        // full - cannot keep the filesystem from opening. `enqueue` has logged
        // it; the write is live for this session and stays journaled for the
        // next start.
      }
    }
  }

  /**
   * Commit one journaled write.
   *
   * If its name has been taken since - by another tab, or by bundled content
   * seeded in the meantime - the write is kept under a "(recovered)" name
   * instead of failing. Replaying it as it was would break the unique name
   * index, and the journal would then fail the same way on every start.
   */
  private async replayPut(replayed: VfsPut, change: "created" | "updated"): Promise<void> {
    // Its folder has gone since it was journaled - deleted in another tab, or
    // never stored because the folder's own entry was dropped from the
    // journal first. Written as it was, the file would sit under no folder.
    const put = this.index.getRecord(replayed.record.parentId)
      ? replayed
      : { ...replayed, record: this.recoveredRecord({ ...replayed.record, parentId: ROOT_ID }) };
    const holder = this.index.childIdByName(put.record.parentId, put.record.name);
    const clashes = holder !== undefined && holder !== put.record.id;
    try {
      await this.stage(clashes ? { ...put, record: this.recoveredRecord(put.record) } : put, change);
    } catch (error) {
      // A clash the index could not see: the other write landed after it was loaded.
      if (clashes || !isVfsError(error, "EXISTS")) throw error;
      await this.stage({ ...put, record: this.recoveredRecord(put.record) }, change);
    }
  }

  /**
   * Whether a write of this node has not landed: its bytes or metadata are
   * still held here, or its journal entry has not been settled. A node the
   * store holds as this tab does has none of these, and is not staged again
   * on this tab's say-so: it may have been deleted elsewhere.
   */
  private hasUnlanded(id: string): boolean {
    return (
      this.pendingContent.has(id) ||
      this.pendingMeta.has(id) ||
      this.journal.pending().some((entry) => entry.kind === "put" && entry.id === id)
    );
  }

  /**
   * Put every node whose folder is missing at the root, under a recovered
   * name, and store it there. A store can hold such nodes from before the
   * paths that led to them were closed; with no path they are listed nowhere
   * and cannot be deleted.
   */
  private adoptOrphans(): void {
    for (const record of this.index.orphans()) this.adopt(record);
  }

  /** Move one node with no folder to the root. Its commit is queued, not awaited. */
  private adopt(record: VfsNodeRecord, fromPath?: string): void {
    const moved = { ...this.recoveredRecord({ ...record, parentId: ROOT_ID }), updatedAt: this.now() };
    // `enqueue` reports a commit that fails; the node is in reach either way.
    this.stage({ record: moved }, "updated", fromPath).catch(() => {});
  }

  /** The same node under a free "<name> (recovered)" beside the name it lost. */
  private recoveredRecord(record: VfsNodeRecord): VfsNodeRecord {
    const stem = record.ext ? stripExtension(record.name, record.ext) : record.name;
    const name = freeFileName(
      `${stem} (recovered)${record.name.slice(stem.length)}`,
      record.ext,
      (candidate) => {
        const holder = this.index.childIdByName(record.parentId, candidate);
        return holder !== undefined && holder !== record.id;
      },
    );
    return withName(record, name, record.ext);
  }

  /**
   * Drop everything, in the backend and in memory, and open again empty.
   *
   * Everything includes what other tabs have journaled and not landed: opening
   * replays every tab's journal, and theirs would come straight back into the
   * store that was just emptied. Opening also starts listening to the other
   * tabs, so the listener from before is stopped first; left running, each
   * clear added one, and every message was taken in once more.
   */
  async clear(): Promise<void> {
    this.stopListening?.();
    this.stopListening = null;
    await this.run(() => this.backend.clear());
    this.index.clear();
    this.pendingContent.clear();
    this.pendingMeta.clear();
    this.pendingKeepsNotes.clear();
    this.journal.reset();
    this.ready = false;
    await this.initialize();
  }

  subscribe(listener: VfsChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Resolves once every queued commit has been attempted. For tests and for
   * unload. A commit that failed rejects the write that queued it, not this.
   */
  async flush(): Promise<void> {
    await this.queue;
  }

  // ---------------------------------------------------------------------------
  // Reads - answered from the index, so no round trip and no loading state
  // ---------------------------------------------------------------------------

  exists(path: string): boolean {
    return this.index.recordAt(normalizePath(path)) !== undefined;
  }

  stat(path: string): VfsNode | null {
    const record = this.index.recordAt(normalizePath(path));
    return record ? this.index.getNode(record.id) : null;
  }

  statById(id: string): VfsNode | null {
    return this.index.getNode(id);
  }

  pathOf(id: string): string | null {
    return this.index.pathOf(id);
  }

  list(path: string, options: VfsListOptions = {}): VfsSearchResult {
    const folder = this.requireFolder(normalizePath(path));
    return this.index.list(folder.id, options);
  }

  search(query: VfsSearchQuery = {}): VfsSearchResult {
    return this.index.search(query);
  }

  extensionsInUse(): string[] {
    return this.index.extensionsInUse();
  }

  typeIdsInUse(): string[] {
    return this.index.typeIdsInUse();
  }

  // ---------------------------------------------------------------------------
  // Reads that touch storage
  // ---------------------------------------------------------------------------

  async readMeta(id: string): Promise<VfsMeta> {
    const pending = this.pendingMeta.get(id);
    if (pending && !this.pendingKeepsNotes.has(id)) {
      return { meta: pending.meta, notes: pending.notes };
    }
    const stored = await this.run(() => this.backend.readMeta(id));
    if (pending) return { meta: pending.meta, notes: stored?.notes ?? [] };
    return stored ? { meta: stored.meta, notes: stored.notes } : EMPTY_META;
  }

  async readMetaMany(ids: readonly string[]): Promise<Map<string, VfsMeta>> {
    const out = new Map<string, VfsMeta>();
    const missing: string[] = [];

    for (const id of ids) {
      const pending = this.pendingMeta.get(id);
      if (pending && !this.pendingKeepsNotes.has(id)) {
        out.set(id, { meta: pending.meta, notes: pending.notes });
      } else {
        missing.push(id);
      }
    }

    if (missing.length > 0) {
      const stored = await this.run(() => this.backend.readMetaMany(missing));
      for (const id of missing) {
        const record = stored.get(id);
        const pending = this.pendingMeta.get(id);
        if (pending) out.set(id, { meta: pending.meta, notes: record?.notes ?? [] });
        else if (record) out.set(id, { meta: record.meta, notes: record.notes });
      }
    }
    return out;
  }

  async readFile(path: string): Promise<VfsFile> {
    const record = this.requireFile(normalizePath(path));
    return this.readFileById(record.id);
  }

  async readFileById(id: string): Promise<VfsFile> {
    const record = this.index.getRecord(id);
    if (!record) throw new VfsError("NOT_FOUND", `No file with id "${id}".`, id);
    if (record.kind !== "file") {
      throw new VfsError("NOT_A_FILE", `"${this.index.pathOf(id)}" is a folder.`, id);
    }

    const content =
      this.pendingContent.get(id) ?? (await this.run(() => this.backend.readContent(id)));
    const meta = await this.readMeta(id);
    const node = this.index.getNode(id) as VfsFileNode | null;
    if (!node) throw new VfsError("NOT_FOUND", `No file with id "${id}".`, id);

    return {
      node: { ...node, encoding: record.encoding },
      meta,
      payload: toPayload(record.encoding, content?.data),
    };
  }

  /**
   * Read many files at once.
   *
   * For a library whose cards draw from the bytes: one transaction rather than
   * one per file, which at a hundred built-ins is the difference between a list
   * and a stall. Folders and ids that are not there are simply absent from the
   * result rather than throwing, so one missing file cannot fail a whole page.
   *
   * Pending writes are honoured the same way the single read honours them, so a
   * file saved a moment ago reads back as saved.
   */
  async readFilesMany(ids: readonly string[]): Promise<Map<string, VfsFile>> {
    const wanted = ids.filter((id) => this.index.getRecord(id)?.kind === "file");
    if (wanted.length === 0) return new Map();

    // What is staged is taken now, before the backend is asked for the rest.
    // A commit that lands during that wait drops its content from the pending
    // map, and the backend was never asked for it: the file came back empty.
    const staged = new Map<string, VfsContentRecord>();
    for (const id of wanted) {
      const content = this.pendingContent.get(id);
      if (content) staged.set(id, content);
    }
    const fromBackend = wanted.filter((id) => !staged.has(id));
    const stored =
      fromBackend.length > 0
        ? await this.run(() => this.backend.readContentMany(fromBackend))
        : new Map<string, VfsContentRecord>();
    const metas = await this.readMetaMany(wanted);

    const out = new Map<string, VfsFile>();
    for (const id of wanted) {
      const record = this.index.getRecord(id);
      const node = this.index.getNode(id) as VfsFileNode | null;
      if (!record || !node) continue;

      // A write staged since is newer than either.
      const content = this.pendingContent.get(id) ?? staged.get(id) ?? stored.get(id);
      out.set(id, {
        node: { ...node, encoding: record.encoding },
        meta: metas.get(id) ?? { meta: {}, notes: [] },
        payload: toPayload(record.encoding, content?.data),
      });
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /**
   * Write a file, resolving once the commit has landed.
   *
   * The journal entry is written synchronously first, so even this form has no
   * window in which a closing tab loses the data.
   *
   * Rejects when the commit fails - a full disk, most often - so a caller never
   * reports a save that did not happen.
   */
  async writeFile(
    path: string,
    payload: VfsPayload,
    options: VfsWriteOptions = {},
  ): Promise<VfsNode> {
    const { value, landed } = this.collect(() => this.writeFileSync(path, payload, options));
    await landed;
    this.askToBeKept();
    return value;
  }

  /**
   * Ask the browser, once, not to clear the site's storage. A save has
   * landed, so there is now something of the user's in it; the files the site
   * seeds are not that, and can be fetched again. Nobody waits for the
   * answer, which the storage meter shows, and the asker reports its own
   * failure. A store that is gone with the tab has nothing to keep.
   */
  private askToBeKept(): void {
    if (this.askedToBeKept || !this.persistent) return;
    this.askedToBeKept = true;
    void this.requestPersistence().catch(() => undefined);
  }

  /**
   * Write a file and return immediately.
   *
   * Safe from a `pagehide` or `visibilitychange` handler, which is the whole
   * reason the journal exists. Nobody is waiting, so a commit that fails is
   * reported only through the `commit-failed` event.
   */
  writeFileSync(path: string, payload: VfsPayload, options: VfsWriteOptions = {}): VfsNode {
    const full = normalizePath(path);
    // The root before the name: the root's basename is empty, so a name check
    // first would report "invalid name" for what is really "that is the root".
    const parentPath = parentOf(full);
    if (parentPath === null) {
      throw new VfsError("INVALID_PATH", "The root is a folder, not a file.", full);
    }
    const name = basenameOf(full);
    assertValidName(name);

    const parent = options.createParents
      ? this.ensureFolderSync(parentPath)
      : this.requireFolder(parentPath);

    const existing = this.index.childIdByName(parent.id, name);
    const previous = existing ? this.index.getRecord(existing) : undefined;

    if (previous) {
      if (options.createOnly) {
        throw new VfsError("EXISTS", `"${full}" already exists.`, full);
      }
      this.assertWritable(previous, full);
      if (previous.kind !== "file") {
        throw new VfsError("NOT_A_FILE", `"${full}" is a folder.`, full);
      }
    }

    const timestamp = this.now();
    const facets = assertValidFacets(options.facets ?? previous?.facets ?? {}, full);

    if (!previous && options.id && this.index.getRecord(options.id)) {
      throw new VfsError("EXISTS", `The id asked for "${full}" is already in use.`, full);
    }

    const record: VfsNodeRecord = {
      id: previous?.id ?? (options.id || this.newId()),
      parentId: parent.id,
      kind: "file",
      name,
      nameKey: foldKey(name),
      ext: resolveExtension(name),
      typeId: options.typeId ?? previous?.typeId ?? "",
      toolId: options.toolId ?? previous?.toolId ?? "",
      encoding: payload.encoding,
      size: sizeOf(payload),
      createdAt: previous?.createdAt ?? timestamp,
      updatedAt: timestamp,
      readOnly: false,
      locked: options.locked ?? previous?.locked ?? false,
      origin: "user",
      builtinKey: previous?.builtinKey ?? "",
      builtinVersion: previous?.builtinVersion ?? 0,
      isPinned: previous?.isPinned ?? false,
      tags: previous?.tags ?? [],
      facets: { ...facets },
    };

    const content: VfsContentRecord = {
      id: record.id,
      encoding: payload.encoding,
      data: payload.data,
    };
    const put: VfsPut = { record, content };
    if (options.meta !== undefined) {
      // Notes are the user's, and a write carries none. Keep the ones a pending
      // write already holds; otherwise only storage knows them, and the commit
      // keeps what it finds there.
      const pending = previous ? this.pendingMeta.get(previous.id) : undefined;
      const known = pending !== undefined && !this.pendingKeepsNotes.has(record.id);
      put.meta = { id: record.id, meta: options.meta, notes: known ? [...pending.notes] : [] };
      if (previous && !known) put.keepNotes = true;
    }

    this.stage(put, previous ? "updated" : "created");
    return this.index.getNode(record.id) as VfsNode;
  }

  /** Create a folder, failing if a sibling already holds the name. */
  async createFolder(path: string, options: VfsCreateFolderOptions = {}): Promise<VfsNode> {
    const { value, landed } = this.collect(() =>
      options.createParents
        ? toNode(this.ensureFolderSync(path, options), normalizePath(path))
        : this.createFolderSync(normalizePath(path), options),
    );
    await landed;
    return value;
  }

  private createFolderSync(full: string, options: VfsCreateFolderOptions = {}): VfsNode {
    const name = basenameOf(full);
    assertValidName(name);
    const parentPath = parentOf(full);
    if (parentPath === null) {
      throw new VfsError("EXISTS", "The root already exists.", full);
    }
    const parent = this.requireFolder(parentPath);

    if (this.index.childIdByName(parent.id, name) !== undefined) {
      throw new VfsError("EXISTS", `"${full}" already exists.`, full);
    }

    const timestamp = this.now();
    const record: VfsNodeRecord = {
      ...createRootRecord(timestamp),
      id: this.newId(),
      parentId: parent.id,
      name,
      nameKey: foldKey(name),
      typeId: options.typeId ?? "",
      facets: { ...assertValidFacets(options.facets ?? {}, full) },
    };

    const meta: VfsMetaRecord | undefined =
      options.meta === undefined ? undefined : { id: record.id, meta: options.meta, notes: [] };

    this.stage({ record, meta }, "created");
    return this.index.getNode(record.id) as VfsNode;
  }

  /**
   * mkdir -p. Returns the folder record, creating any missing ancestor.
   *
   * `options` describe the folder being asked for, not the ancestors made on
   * the way to it - a project's machine belongs on the project, not on
   * `/Assembly` above it. A folder that already exists keeps what it has;
   * changing it is `setFacets`' job, so "ensure" never mutates.
   */
  private ensureFolderSync(path: string, options: VfsCreateFolderOptions = {}): VfsNodeRecord {
    const full = normalizePath(path);
    const existing = this.index.recordAt(full);
    if (existing) {
      if (existing.kind !== "folder") {
        throw new VfsError("NOT_A_FOLDER", `"${full}" is a file.`, full);
      }
      return existing;
    }
    const parentPath = parentOf(full);
    if (parentPath === null) throw new VfsError("NOT_FOUND", "The root is missing.", full);
    this.ensureFolderSync(parentPath);
    const created = this.createFolderSync(full, options);
    return this.index.getRecord(created.id) as VfsNodeRecord;
  }

  async ensureFolder(path: string): Promise<VfsNode> {
    const { value: record, landed } = this.collect(() => this.ensureFolderSync(path));
    await landed;
    return this.index.getNode(record.id) as VfsNode;
  }

  async rename(path: string, newName: string): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertNotRoot(record, full, "renamed");
    assertValidName(newName);
    this.assertWritable(record, full);

    const sibling = this.index.childIdByName(record.parentId, newName);
    if (sibling !== undefined && sibling !== record.id) {
      throw new VfsError("EXISTS", `"${newName}" already exists here.`, full);
    }

    const renamed = withName({ ...record, updatedAt: this.now() }, newName, record.kind === "file" ? resolveExtension(newName) : "");

    await this.stage({ record: renamed }, "updated", full);
    return this.index.getNode(record.id) as VfsNode;
  }

  async move(path: string, newParentPath: string): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertNotRoot(record, full, "moved");
    this.assertWritable(record, full);

    const target = this.requireFolder(normalizePath(newParentPath));
    if (this.index.isAncestorOf(record.id, target.id)) {
      throw new VfsError("CYCLE", "A folder cannot be moved inside itself.", full);
    }
    if (this.index.childIdByName(target.id, record.name) !== undefined) {
      throw new VfsError("EXISTS", `"${record.name}" already exists there.`, full);
    }

    const moved: VfsNodeRecord = { ...record, parentId: target.id, updatedAt: this.now() };
    await this.stage({ record: moved }, "updated", full);
    return this.index.getNode(record.id) as VfsNode;
  }

  /**
   * Copy a file, or a folder with everything in it.
   *
   * Every copy is the user's own and never locked, whatever the source was -
   * which is what makes "Save As" the answer to editing a built-in.
   *
   * A folder is copied one item at a time, folders before what they hold, so
   * no more than one file's bytes are held or journaled at once. A commit that
   * fails takes back what was copied so far: the journal holds only the item
   * that failed, so nothing would finish the copy, and half of one looks like
   * a copy.
   */
  async copy(path: string, targetPath: string): Promise<VfsNode> {
    const source = this.requireNode(normalizePath(path));
    const full = normalizePath(targetPath);
    const name = basenameOf(full);
    assertValidName(name);

    const parentPath = parentOf(full);
    if (parentPath === null) throw new VfsError("INVALID_PATH", "Cannot copy onto the root.", full);
    const parent = this.requireFolder(parentPath);
    if (source.kind === "folder" && this.index.isAncestorOf(source.id, parent.id)) {
      throw new VfsError("CYCLE", "A folder cannot be copied inside itself.", full);
    }
    if (this.index.childIdByName(parent.id, name) !== undefined) {
      throw new VfsError("EXISTS", `"${full}" already exists.`, full);
    }

    // What is copied is what is there now: listed before the first copy exists, parents before children.
    const originals = [source, ...this.index.descendantsOf(source.id).map((id) => this.index.getRecord(id) as VfsNodeRecord)];
    const timestamp = this.now();
    const copyOf = new Map<string, string>();

    try {
      for (const original of originals) {
        const isTop = original.id === source.id;
        const parentId = isTop ? parent.id : copyOf.get(original.parentId);
        // Gone since the copy began, in another tab or by another call: there is nothing of it left to copy.
        if (parentId === undefined || !this.index.getRecord(original.id)) continue;
        const put = await this.copyOfNode(original, parentId, isTop ? name : original.name, timestamp);
        copyOf.set(original.id, put.record.id);
        await this.stage(put, "created");
      }
    } catch (cause) {
      // A single file's failed copy stays journaled, as any failed write does. A folder's is taken back.
      const made = copyOf.get(source.id);
      const madePath = source.kind === "folder" && made !== undefined ? this.index.pathOf(made) : null;
      if (madePath) await this.remove(madePath, { recursive: true }).catch(() => {});
      throw cause;
    }

    return this.index.getNode(copyOf.get(source.id) as string) as VfsNode;
  }

  /** One node's copy, with its content and metadata: the user's own, unlocked and unpinned. */
  private async copyOfNode(original: VfsNodeRecord, parentId: string, name: string, timestamp: number): Promise<VfsPut> {
    const record = withName(
      {
        ...original,
        id: this.newId(),
        parentId,
        createdAt: timestamp,
        updatedAt: timestamp,
        readOnly: false,
        locked: false,
        origin: "user",
        builtinKey: "",
        builtinVersion: 0,
        isPinned: false,
      },
      name,
      original.kind === "file" ? resolveExtension(name) : "",
    );

    const put: VfsPut = { record };
    if (original.kind === "file") {
      const content =
        this.pendingContent.get(original.id) ??
        (await this.run(() => this.backend.readContent(original.id)));
      if (content) put.content = { ...content, id: record.id };
      const meta = await this.readMeta(original.id);
      put.meta = { id: record.id, meta: meta.meta, notes: [...meta.notes] };
    }
    return put;
  }

  async remove(path: string, options: { recursive?: boolean } = {}): Promise<void> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertNotRoot(record, full, "removed");
    this.assertWritable(record, full);

    const descendants = this.index.descendantsOf(record.id);
    if (record.kind === "folder" && descendants.length > 0 && !options.recursive) {
      throw new VfsError("FOLDER_NOT_EMPTY", `"${full}" is not empty.`, full);
    }

    // A read-only file anywhere beneath means the folder cannot go either;
    // reporting that up front beats deleting half a tree and then stopping.
    for (const id of descendants) {
      const child = this.index.getRecord(id);
      if (child?.readOnly) {
        throw new VfsError(
          "READ_ONLY",
          `"${full}" holds built-in content that cannot be deleted.`,
          full,
        );
      }
      if (child?.locked) {
        throw new VfsError("LOCKED", `"${full}" holds a locked file.`, full);
      }
    }

    const ids = [record.id, ...descendants];
    for (const id of ids) {
      this.index.remove(id);
      this.pendingContent.delete(id);
      this.pendingMeta.delete(id);
    }
    const entry = this.journal.delete(ids);
    this.emit({ type: "removed", id: record.id, path: full, kind: record.kind });
    await this.enqueue({ puts: [], deletes: ids }, entry, full);
  }

  // ---------------------------------------------------------------------------
  // Flags and metadata
  // ---------------------------------------------------------------------------

  async setLocked(path: string, locked: boolean): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertNotRoot(record, full, "locked");
    if (record.readOnly) {
      throw new VfsError("READ_ONLY", `"${full}" is built-in and always read-only.`, full);
    }
    return this.patch(record, { locked });
  }

  async setMeta(path: string, meta: Record<string, unknown>): Promise<VfsNode> {
    const full = normalizePath(path);
    // A folder carries metadata too - an IDE project is a folder, and what
    // machine it targets belongs on the folder, not on one file inside it.
    const record = this.requireNode(full);
    this.assertWritable(record, full);

    const existing = await this.readMeta(record.id);
    const updated: VfsNodeRecord = { ...this.recordNow(record.id, full), updatedAt: this.now() };
    await this.stage(
      { record: updated, meta: { id: record.id, meta, notes: [...existing.notes] } },
      "updated",
    );
    return this.index.getNode(record.id) as VfsNode;
  }

  async setFacets(path: string, facets: VfsFacets): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertNotRoot(record, full, "tagged");
    this.assertWritable(record, full);
    return this.patch(record, { facets: { ...assertValidFacets(facets, full) } });
  }

  async setTypeId(path: string, typeId: string): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireFile(full);
    this.assertWritable(record, full);
    return this.patch(record, { typeId });
  }

  /**
   * Pin, tag and annotate.
   *
   * Allowed on built-in content, deliberately: a bundled character set can be
   * pinned and annotated even though its bytes cannot be edited, which is what
   * the tools do today.
   */
  async setUserMeta(path: string, patch: VfsUserMetaPatch): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);

    const changes: Partial<VfsNodeRecord> = {};
    if (patch.isPinned !== undefined) changes.isPinned = patch.isPinned;
    if (patch.tags !== undefined) changes.tags = [...patch.tags];

    if (patch.notes !== undefined && record.kind === "file") {
      const existing = await this.readMeta(record.id);
      const updated: VfsNodeRecord = { ...this.recordNow(record.id, full), ...changes, updatedAt: this.now() };
      await this.stage(
        { record: updated, meta: { id: record.id, meta: existing.meta, notes: [...patch.notes] } },
        "updated",
      );
      return this.index.getNode(record.id) as VfsNode;
    }

    return this.patch(record, changes);
  }

  // ---------------------------------------------------------------------------
  // Bundled content
  // ---------------------------------------------------------------------------

  /**
   * Put bundled content into the filesystem, or bring it up to date.
   *
   * The one supported way to create a read-only node - `writeFile` always
   * produces a user file, deliberately, so nothing a tool does by accident can
   * mint something the user then cannot delete.
   *
   * Reconciliation is by `builtinVersion`, not by content: a stored copy at the
   * same version or newer is left alone, and only an older one is rewritten.
   * What the *user* added survives that rewrite - pins, tags and notes are
   * carried across, because a built-in the user annotated and then saw updated
   * should not quietly lose the annotation.
   */
  async seedBuiltin(
    path: string,
    payload: VfsPayload,
    options: VfsSeedOptions,
  ): Promise<VfsSeedReport> {
    const { report, landed } = await this.seedOne(path, payload, options, this.builtinsByKey([options.typeId]));
    await landed;
    return report;
  }

  /**
   * Seed many, one commit each, and wait for them all.
   *
   * A path that something of the user's already holds is reported in `blocked`
   * and skipped, so one taken name cannot keep the rest of a library out.
   */
  async seedBuiltins(entries: readonly VfsSeedEntry[]): Promise<VfsSeedReport> {
    const total: VfsSeedReport = { written: 0, updated: 0, unchanged: 0, blocked: [] };
    const commits: Promise<void>[] = [];
    const stored = this.builtinsByKey(entries.map((entry) => entry.options.typeId));
    for (const entry of entries) {
      try {
        const { report, landed } = await this.seedOne(entry.path, entry.payload, entry.options, stored);
        total.written += report.written;
        total.updated += report.updated;
        total.unchanged += report.unchanged;
        commits.push(landed);
      } catch (error) {
        if (!isVfsError(error, "EXISTS") && !isVfsError(error, "NOT_A_FILE")) throw error;
        total.blocked.push(normalizePath(entry.path));
      }
    }
    await Promise.all(commits);
    return total;
  }

  /**
   * The bundled files already stored, by type and `builtinKey`.
   *
   * The key is a bundled file's identity, and its path is not: the folder it
   * was seeded into is an ordinary folder that the user can rename or move.
   * Looked for at its path only, every built-in under a renamed folder was
   * written a second time, and neither copy could be deleted.
   */
  private builtinsByKey(typeIds: readonly string[]): Map<string, VfsNodeRecord> {
    const stored = new Map<string, VfsNodeRecord>();
    for (const node of this.index.search({ typeIds: [...new Set(typeIds)] }).nodes) {
      const record = this.index.getRecord(node.id);
      if (record?.origin === "builtin" && record.builtinKey) stored.set(builtinId(record.typeId, record.builtinKey), record);
    }
    return stored;
  }

  /** Stage one bundled file. `landed` settles with its commit, if it needed one. */
  private async seedOne(
    path: string,
    payload: VfsPayload,
    options: VfsSeedOptions,
    stored: Map<string, VfsNodeRecord>,
  ): Promise<{ report: VfsSeedReport; landed: Promise<void> }> {
    const full = normalizePath(path);
    const parentPath = parentOf(full);
    if (parentPath === null) {
      throw new VfsError("INVALID_PATH", "The root is a folder, not a file.", full);
    }
    const name = basenameOf(full);
    assertValidName(name);

    if (!options.builtinKey) {
      throw new VfsError("INVALID_NAME", "Bundled content needs a builtinKey.", full);
    }

    // The stored copy is the one that holds the key, wherever it sits now. It
    // is brought up to date there, under the name it has: nothing is created
    // at the bundled path, and whatever holds that path is not in the way.
    const held = stored.get(builtinId(options.typeId, options.builtinKey));
    if (held) return this.reseed(held, held.parentId, held.name, payload, options, Promise.resolve());

    const folders = this.collect(() => this.ensureFolderSync(parentPath));
    const parent = folders.value;
    const existingId = this.index.childIdByName(parent.id, name);
    const previous = existingId ? this.index.getRecord(existingId) : undefined;

    if (previous && previous.kind !== "file") {
      throw new VfsError("NOT_A_FILE", `"${full}" is a folder.`, full);
    }
    // A user's own file already sitting at that path is not ours to replace.
    if (previous && previous.origin !== "builtin") {
      throw new VfsError(
        "EXISTS",
        `"${full}" is a file you saved, so the bundled copy was not written.`,
        full,
      );
    }
    return this.reseed(previous, parent.id, name, payload, options, folders.landed);
  }

  /**
   * Write a bundled file over `previous`, the stored copy it replaces, or as a
   * new file when there is none. A stored copy at this version or a newer one
   * is left as it is.
   */
  private async reseed(
    stored: VfsNodeRecord | undefined,
    intoId: string,
    asName: string,
    payload: VfsPayload,
    options: VfsSeedOptions,
    foldersLanded: Promise<void>,
  ): Promise<{ report: VfsSeedReport; landed: Promise<void> }> {
    if (stored && stored.builtinVersion >= options.builtinVersion) {
      return { report: { written: 0, updated: 0, unchanged: 1, blocked: [] }, landed: foldersLanded };
    }

    // Notes are the user's. A re-seed replaces the bundled metadata and keeps
    // them, which is the whole reason this is not just a write. They are read
    // before the record is built, not after: the read takes time, and a pin or
    // a move made meanwhile belongs in what is written.
    const notes = stored ? (await this.readMeta(stored.id)).notes : [];
    const previous = stored ? (this.index.getRecord(stored.id) ?? stored) : undefined;
    const parentId = previous?.parentId ?? intoId;
    const name = previous?.name ?? asName;

    const full = previous ? (this.index.pathOf(previous.id) ?? name) : joinPath(this.index.pathOf(parentId) ?? ROOT_PATH, name);
    const timestamp = this.now();
    const record: VfsNodeRecord = {
      id: previous?.id ?? this.newId(),
      parentId,
      kind: "file",
      name,
      nameKey: foldKey(name),
      ext: resolveExtension(name),
      typeId: options.typeId,
      toolId: options.toolId ?? "",
      encoding: payload.encoding,
      size: sizeOf(payload),
      createdAt: previous?.createdAt ?? timestamp,
      updatedAt: timestamp,
      readOnly: true,
      locked: false,
      origin: "builtin",
      builtinKey: options.builtinKey,
      builtinVersion: options.builtinVersion,
      // The user's own marks, carried across the update.
      isPinned: previous?.isPinned ?? false,
      tags: previous?.tags ?? [],
      facets: { ...assertValidFacets(options.facets ?? {}, full) },
    };

    const content: VfsContentRecord = {
      id: record.id,
      encoding: payload.encoding,
      data: payload.data,
    };
    const meta: VfsMetaRecord = { id: record.id, meta: options.meta ?? {}, notes: [...notes] };

    const staged = this.stage({ record, content, meta }, previous ? "updated" : "created");
    return {
      report: previous
        ? { written: 0, updated: 1, unchanged: 0, blocked: [] }
        : { written: 1, updated: 0, unchanged: 0, blocked: [] },
      landed: Promise.all([foldersLanded, staged]).then(() => undefined),
    };
  }

  // ---------------------------------------------------------------------------
  // Space
  // ---------------------------------------------------------------------------

  async space(): Promise<VfsSpaceReport> {
    const totals = this.index.totals();
    const estimate = await readEstimate();

    return {
      vfsBytes: totals.bytes,
      fileCount: totals.files,
      folderCount: totals.folders,
      usage: estimate?.usage ?? null,
      quota: estimate?.quota ?? null,
      available:
        estimate && estimate.quota !== undefined && estimate.usage !== undefined
          ? Math.max(0, estimate.quota - estimate.usage)
          : null,
      persisted: estimate?.persisted ?? false,
      estimateAvailable: estimate !== null,
    };
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private async patch(record: VfsNodeRecord, changes: Partial<VfsNodeRecord>): Promise<VfsNode> {
    const updated: VfsNodeRecord = { ...record, ...changes, updatedAt: this.now() };
    await this.stage({ record: updated }, "updated");
    return this.index.getNode(record.id) as VfsNode;
  }

  /**
   * Run a synchronous step and hand back a promise for the commits it queued.
   *
   * For the calls that may stage more than one change - a file plus the folders
   * above it. The step cannot yield, so the promise covers this caller's writes
   * and nobody else's.
   */
  private collect<T>(step: () => T): { value: T; landed: Promise<void> } {
    const commits: Promise<void>[] = [];
    this.collecting = commits;
    try {
      const value = step();
      const landed = Promise.all(commits).then(() => undefined);
      // Awaited by every caller, but not always in the same tick.
      landed.catch(() => {});
      return { value, landed };
    } finally {
      this.collecting = null;
    }
  }

  /**
   * Apply a change in memory, journal it, and queue the commit.
   *
   * The index and the journal are updated before the commit is queued, which is
   * what makes a read immediately after a write return the new state and what
   * makes `writeFileSync` safe to call as the tab closes.
   *
   * The returned promise settles with the commit and rejects if it failed.
   */
  private stage(change: VfsPut, kind: "created" | "updated", fromPath?: string): Promise<void> {
    const put = this.withUnlanded(change);
    this.index.upsert(put.record);
    if (put.content) this.pendingContent.set(put.record.id, put.content);
    if (put.meta) {
      this.pendingMeta.set(put.record.id, put.meta);
      if (put.keepNotes) this.pendingKeepsNotes.add(put.record.id);
      else this.pendingKeepsNotes.delete(put.record.id);
    }

    // A payload its size already says is too large is not encoded just to be
    // measured and thrown away: every byte to base64, then the entry to JSON.
    const payload = put.content as { encoding: "bytes" | "text" | "json"; data: unknown } | undefined;
    const entry =
      payload && isTooLargeToJournal(payload)
        ? this.journal.skip(put.record.id)
        : this.journal.put(put.record, payload ? serializePayload(payload) : undefined, put.meta, put.keepNotes);

    const path = this.index.pathOf(put.record.id) ?? "/";
    // A rename or move is reported as "moved" and carries where it came from,
    // so a listener watching one folder knows to drop the node as well as add it.
    if (fromPath !== undefined) {
      this.emit({ type: "moved", id: put.record.id, path, fromPath, kind: put.record.kind });
    } else {
      this.emit({ type: kind, id: put.record.id, path, kind: put.record.kind });
    }

    return this.enqueue({ puts: [put], deletes: [] }, entry, path);
  }

  /**
   * A change, together with what an earlier write of the same node has not
   * landed yet.
   *
   * A change to the record alone - a pin, a lock, a rename, a move - carries no
   * bytes and no metadata. The journal holds one entry per node, so staged by
   * itself after a save whose commit failed or was still queued, it replaced
   * that save's entry with one that had no bytes; its own commit then landed
   * and settled it. The session went on reading the save from memory, and the
   * next one found the bytes from before it, or none.
   *
   * So the change takes the unlanded bytes and metadata with it: its commit
   * stores them, and its journal entry holds them until it does.
   */
  private withUnlanded(put: VfsPut): VfsPut {
    const id = put.record.id;
    const content = put.content ?? this.pendingContent.get(id);
    const meta = put.meta ?? this.pendingMeta.get(id);
    if (content === put.content && meta === put.meta) return put;
    return { ...put, content, meta, keepNotes: put.meta ? put.keepNotes : this.pendingKeepsNotes.has(id) };
  }

  /**
   * Queue one commit behind the ones already waiting.
   *
   * `entry` is this change's own journal record, or null when it was too large
   * to journal. Only that entry is settled when the commit lands: an earlier
   * write whose commit failed keeps its entry, so the next start replays it.
   */
  private enqueue(
    batch: VfsCommitBatch,
    entry: VfsJournalEntry | null,
    path: string,
  ): Promise<void> {
    const landed = this.queue
      .then(() => this.run(() => this.backend.commit(batch)))
      .then(
        () => {
          // Only what this commit wrote: a newer write to the same node may
          // be queued behind it, and reads must keep seeing that one.
          for (const put of batch.puts) {
            const id = put.record.id;
            if (this.pendingContent.get(id) === put.content) this.pendingContent.delete(id);
            if (this.pendingMeta.get(id) === put.meta) {
              this.pendingMeta.delete(id);
              this.pendingKeepsNotes.delete(id);
            }
          }
          if (entry) this.journal.settle([entry]);
          this.channel?.post({ puts: batch.puts.map((put) => put.record), deletes: [...batch.deletes] });
        },
        (error: VfsError) => {
          console.error(
            entry
              ? `[vfs] commit failed for "${path}" (${error.code}); the write stays journaled`
              : `[vfs] commit failed for "${path}" (${error.code}); not journaled`,
            error,
          );
          this.emit({ type: "commit-failed", code: error.code, path, journaled: entry !== null });
          throw error;
        },
      );

    this.queue = landed.catch(() => {});
    this.collecting?.push(landed);
    return landed;
  }

  private async run<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof VfsError) throw error;
      throw new VfsError(codeForDomException(error), describe(error), undefined, error);
    }
  }

  private emit(event: VfsChangeEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  /**
   * A node's record as the index holds it now, for a call that read it and
   * then waited. Staging the copy from before the wait would put back whatever
   * was staged meanwhile: a rename undone, a pin lost, a deleted file returned.
   */
  private recordNow(id: string, path: string): VfsNodeRecord {
    const record = this.index.getRecord(id);
    if (!record) throw new VfsError("NOT_FOUND", `"${path}" does not exist.`, path);
    return record;
  }

  private requireNode(path: string): VfsNodeRecord {
    const record = this.index.recordAt(path);
    if (!record) throw new VfsError("NOT_FOUND", `"${path}" does not exist.`, path);
    return record;
  }

  private requireFolder(path: string): VfsNodeRecord {
    const record = this.requireNode(path);
    if (record.kind !== "folder") {
      throw new VfsError("NOT_A_FOLDER", `"${path}" is a file.`, path);
    }
    return record;
  }

  private requireFile(path: string): VfsNodeRecord {
    const record = this.requireNode(path);
    if (record.kind !== "file") {
      throw new VfsError("NOT_A_FILE", `"${path}" is a folder.`, path);
    }
    return record;
  }

  /** The root is not renamed, moved, removed, locked or tagged. */
  private assertNotRoot(record: VfsNodeRecord, path: string, verb: string): void {
    if (record.id === ROOT_ID) {
      throw new VfsError("READ_ONLY", `The root cannot be ${verb}.`, path);
    }
  }

  /**
   * The one place read-only and locked are enforced.
   *
   * Read-only comes first: it can never be cleared, so offering to unlock a
   * built-in would be a dead end.
   */
  private assertWritable(record: VfsNodeRecord, path: string): void {
    if (record.readOnly) {
      throw new VfsError("READ_ONLY", `"${path}" is built-in. Save a copy to make changes.`, path);
    }
    if (record.locked) {
      throw new VfsError("LOCKED", `"${path}" is locked.`, path);
    }
  }
}

function sizeOf(payload: VfsPayload): number {
  switch (payload.encoding) {
    case "bytes":
      return payload.data.byteLength;
    case "text":
      return new TextEncoder().encode(payload.data).byteLength;
    default:
      try {
        return new TextEncoder().encode(JSON.stringify(payload.data) ?? "").byteLength;
      } catch {
        return 0;
      }
  }
}

function toPayload(encoding: VfsNodeRecord["encoding"], data: unknown): VfsPayload {
  switch (encoding) {
    case "bytes":
      return { encoding: "bytes", data: (data as Uint8Array) ?? new Uint8Array() };
    case "text":
      return { encoding: "text", data: (data as string) ?? "" };
    default:
      return { encoding: "json", data: data ?? null };
  }
}

function describe(error: unknown): string {
  return errorMessage(error, "The filesystem could not complete the operation.");
}

/** navigator.storage is absent in jsdom and in some WebKit builds. */
async function readEstimate(): Promise<{
  usage?: number;
  quota?: number;
  persisted: boolean;
} | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    return { usage: estimate.usage, quota: estimate.quota, persisted };
  } catch {
    return null;
  }
}

export { NO_PARENT, ROOT_ID, ROOT_PATH, joinPath };

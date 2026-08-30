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

import { VfsError, codeForDomException } from "@/core/vfs/lib/errors";
import { VfsIndex } from "@/core/vfs/lib/VfsIndex";
import { VfsJournal, deserializePayload, serializePayload } from "@/core/vfs/lib/journal";
import type { VfsJournalEntry } from "@/core/vfs/lib/journal";
import type { VfsBackend, VfsCommitBatch, VfsPut } from "@/core/vfs/lib/backend";
import {
  NO_PARENT,
  ROOT_ID,
  assertValidFacets,
  createRootRecord,
  type VfsContentRecord,
  type VfsMetaRecord,
  type VfsNodeRecord,
  toNode,
} from "@/core/vfs/lib/records";
import {
  ROOT_PATH,
  assertValidName,
  basenameOf,
  foldKey,
  joinPath,
  normalizePath,
  parentOf,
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

/** Injected so tests can pin timestamps instead of racing the clock. */
export interface FileSystemOptions {
  journal?: VfsJournal;
  now?: () => number;
  newId?: () => string;
}

const EMPTY_META: VfsMeta = { meta: {}, notes: [] };

export class FileSystem {
  private readonly index = new VfsIndex();
  private readonly journal: VfsJournal;
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly listeners = new Set<VfsChangeListener>();

  /** Written but not yet committed. Reads consult these first. */
  private pendingContent = new Map<string, VfsContentRecord>();
  private pendingMeta = new Map<string, VfsMetaRecord>();

  /** Serialises commits, so two saves of one file land in order. */
  private queue: Promise<void> = Promise.resolve();
  private ready = false;

  constructor(
    private readonly backend: VfsBackend,
    options: FileSystemOptions = {},
  ) {
    this.journal = options.journal ?? new VfsJournal();
    this.now = options.now ?? (() => Date.now());
    this.newId = options.newId ?? (() => crypto.randomUUID());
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
    this.ready = true;
  }

  /**
   * Apply whatever the last session did not manage to commit.
   *
   * Newest wins: an entry older than the record already stored is a write that
   * did land, and replaying it would undo whatever came after.
   */
  private async replayJournal(): Promise<void> {
    const pending = this.journal.load();
    if (pending.length === 0) return;

    const batch: VfsCommitBatch = { puts: [], deletes: [] };

    for (const entry of pending) {
      if (entry.kind === "delete") {
        batch.deletes.push(...entry.ids);
        for (const id of entry.ids) this.index.remove(id);
        continue;
      }
      const existing = this.index.getRecord(entry.record.id);
      if (existing && existing.updatedAt > entry.record.updatedAt) continue;

      const put: VfsPut = { record: entry.record };
      if (entry.payload) put.content = deserializePayload(entry.record.id, entry.payload);
      if (entry.meta) put.meta = entry.meta;
      batch.puts.push(put);
      this.index.upsert(entry.record);
    }

    if (batch.puts.length > 0 || batch.deletes.length > 0) {
      await this.run(() => this.backend.commit(batch));
    }
    this.journal.reset();
  }

  /** Drop everything, in the backend and in memory. */
  async clear(): Promise<void> {
    await this.run(() => this.backend.clear());
    this.index.clear();
    this.pendingContent.clear();
    this.pendingMeta.clear();
    this.journal.reset();
    this.ready = false;
    await this.initialize();
  }

  subscribe(listener: VfsChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Resolves once every queued commit has landed. For tests and for unload. */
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
    if (pending) return { meta: pending.meta, notes: pending.notes };
    const stored = await this.run(() => this.backend.readMeta(id));
    return stored ? { meta: stored.meta, notes: stored.notes } : EMPTY_META;
  }

  async readMetaMany(ids: readonly string[]): Promise<Map<string, VfsMeta>> {
    const out = new Map<string, VfsMeta>();
    const missing: string[] = [];

    for (const id of ids) {
      const pending = this.pendingMeta.get(id);
      if (pending) out.set(id, { meta: pending.meta, notes: pending.notes });
      else missing.push(id);
    }

    if (missing.length > 0) {
      const stored = await this.run(() => this.backend.readMetaMany(missing));
      for (const [id, record] of stored) out.set(id, { meta: record.meta, notes: record.notes });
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

    const fromBackend = wanted.filter((id) => !this.pendingContent.has(id));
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

      const content = this.pendingContent.get(id) ?? stored.get(id);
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
   */
  async writeFile(
    path: string,
    payload: VfsPayload,
    options: VfsWriteOptions = {},
  ): Promise<VfsNode> {
    const node = this.writeFileSync(path, payload, options);
    await this.flush();
    return node;
  }

  /**
   * Write a file and return immediately.
   *
   * Safe from a `pagehide` or `visibilitychange` handler, which is the whole
   * reason the journal exists.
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

    const record: VfsNodeRecord = {
      id: previous?.id ?? this.newId(),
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
    const meta: VfsMetaRecord | undefined =
      options.meta === undefined ? undefined : { id: record.id, meta: options.meta, notes: [] };

    this.stage({ record, content, meta }, previous ? "updated" : "created");
    return this.index.getNode(record.id) as VfsNode;
  }

  /** Create a folder, failing if a sibling already holds the name. */
  async createFolder(path: string, options: VfsCreateFolderOptions = {}): Promise<VfsNode> {
    const node = options.createParents
      ? toNode(this.ensureFolderSync(path, options), normalizePath(path))
      : this.createFolderSync(normalizePath(path), options);
    await this.flush();
    return node;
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
    const record = this.ensureFolderSync(path);
    await this.flush();
    return this.index.getNode(record.id) as VfsNode;
  }

  async rename(path: string, newName: string): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    assertValidName(newName);
    this.assertWritable(record, full);

    const sibling = this.index.childIdByName(record.parentId, newName);
    if (sibling !== undefined && sibling !== record.id) {
      throw new VfsError("EXISTS", `"${newName}" already exists here.`, full);
    }

    const renamed: VfsNodeRecord = {
      ...record,
      name: newName,
      nameKey: foldKey(newName),
      ext: record.kind === "file" ? resolveExtension(newName) : "",
      updatedAt: this.now(),
    };

    this.stage({ record: renamed }, "updated", full);
    await this.flush();
    return this.index.getNode(record.id) as VfsNode;
  }

  async move(path: string, newParentPath: string): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    this.assertWritable(record, full);

    const target = this.requireFolder(normalizePath(newParentPath));
    if (this.index.isAncestorOf(record.id, target.id)) {
      throw new VfsError("CYCLE", "A folder cannot be moved inside itself.", full);
    }
    if (this.index.childIdByName(target.id, record.name) !== undefined) {
      throw new VfsError("EXISTS", `"${record.name}" already exists there.`, full);
    }

    const moved: VfsNodeRecord = { ...record, parentId: target.id, updatedAt: this.now() };
    this.stage({ record: moved }, "updated", full);
    await this.flush();
    return this.index.getNode(record.id) as VfsNode;
  }

  /**
   * Copy a file or folder.
   *
   * The copy is always the user's own and never locked, whatever the source
   * was - which is what makes "Save As" the answer to editing a built-in.
   */
  async copy(path: string, targetPath: string): Promise<VfsNode> {
    const source = this.requireNode(normalizePath(path));
    const full = normalizePath(targetPath);
    const name = basenameOf(full);
    assertValidName(name);

    const parentPath = parentOf(full);
    if (parentPath === null) throw new VfsError("INVALID_PATH", "Cannot copy onto the root.", full);
    const parent = this.requireFolder(parentPath);
    if (this.index.childIdByName(parent.id, name) !== undefined) {
      throw new VfsError("EXISTS", `"${full}" already exists.`, full);
    }

    const timestamp = this.now();
    const copyRecord: VfsNodeRecord = {
      ...source,
      id: this.newId(),
      parentId: parent.id,
      name,
      nameKey: foldKey(name),
      ext: source.kind === "file" ? resolveExtension(name) : "",
      createdAt: timestamp,
      updatedAt: timestamp,
      readOnly: false,
      locked: false,
      origin: "user",
      builtinKey: "",
      builtinVersion: 0,
      isPinned: false,
    };

    const put: VfsPut = { record: copyRecord };
    if (source.kind === "file") {
      const content =
        this.pendingContent.get(source.id) ??
        (await this.run(() => this.backend.readContent(source.id)));
      if (content) put.content = { ...content, id: copyRecord.id };
      const meta = await this.readMeta(source.id);
      put.meta = { id: copyRecord.id, meta: meta.meta, notes: [...meta.notes] };
    }

    this.stage(put, "created");
    await this.flush();
    return this.index.getNode(copyRecord.id) as VfsNode;
  }

  async remove(path: string, options: { recursive?: boolean } = {}): Promise<void> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
    if (record.id === ROOT_ID) {
      throw new VfsError("READ_ONLY", "The root cannot be removed.", full);
    }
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
    this.journal.delete(ids);
    this.emit({ type: "removed", id: record.id, path: full, kind: record.kind });
    this.enqueue({ puts: [], deletes: ids }, []);
    await this.flush();
  }

  // ---------------------------------------------------------------------------
  // Flags and metadata
  // ---------------------------------------------------------------------------

  async setLocked(path: string, locked: boolean): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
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
    const updated: VfsNodeRecord = { ...record, updatedAt: this.now() };
    this.stage(
      { record: updated, meta: { id: record.id, meta, notes: [...existing.notes] } },
      "updated",
    );
    await this.flush();
    return this.index.getNode(record.id) as VfsNode;
  }

  async setFacets(path: string, facets: VfsFacets): Promise<VfsNode> {
    const full = normalizePath(path);
    const record = this.requireNode(full);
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
      const updated: VfsNodeRecord = { ...record, ...changes, updatedAt: this.now() };
      this.stage(
        { record: updated, meta: { id: record.id, meta: existing.meta, notes: [...patch.notes] } },
        "updated",
      );
      await this.flush();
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
    const report = await this.seedOne(path, payload, options);
    await this.flush();
    return report;
  }

  /** Seed many at once, with a single commit. 117 built-ins is one write. */
  async seedBuiltins(entries: readonly VfsSeedEntry[]): Promise<VfsSeedReport> {
    const total: VfsSeedReport = { written: 0, updated: 0, unchanged: 0 };
    for (const entry of entries) {
      const one = await this.seedOne(entry.path, entry.payload, entry.options);
      total.written += one.written;
      total.updated += one.updated;
      total.unchanged += one.unchanged;
    }
    await this.flush();
    return total;
  }

  private async seedOne(
    path: string,
    payload: VfsPayload,
    options: VfsSeedOptions,
  ): Promise<VfsSeedReport> {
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

    const parent = this.ensureFolderSync(parentPath);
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
    if (previous && previous.builtinVersion >= options.builtinVersion) {
      return { written: 0, updated: 0, unchanged: 1 };
    }

    const timestamp = this.now();
    const record: VfsNodeRecord = {
      id: previous?.id ?? this.newId(),
      parentId: parent.id,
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
    // Notes are the user's. A re-seed replaces the bundled metadata and keeps
    // them, which is the whole reason this is not just a write.
    const notes = previous ? (await this.readMeta(previous.id)).notes : [];
    const meta: VfsMetaRecord = { id: record.id, meta: options.meta ?? {}, notes: [...notes] };

    this.stage({ record, content, meta }, previous ? "updated" : "created");
    return previous
      ? { written: 0, updated: 1, unchanged: 0 }
      : { written: 1, updated: 0, unchanged: 0 };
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

  private patch(record: VfsNodeRecord, changes: Partial<VfsNodeRecord>): Promise<VfsNode> {
    const updated: VfsNodeRecord = { ...record, ...changes, updatedAt: this.now() };
    this.stage({ record: updated }, "updated");
    return this.flush().then(() => this.index.getNode(record.id) as VfsNode);
  }

  /**
   * Apply a change in memory, journal it, and queue the commit.
   *
   * The index and the journal are updated before the commit is queued, which is
   * what makes a read immediately after a write return the new state and what
   * makes `writeFileSync` safe to call as the tab closes.
   */
  private stage(put: VfsPut, change: "created" | "updated", fromPath?: string): void {
    this.index.upsert(put.record);
    if (put.content) this.pendingContent.set(put.record.id, put.content);
    if (put.meta) this.pendingMeta.set(put.record.id, put.meta);

    const entry = this.journal.put(
      put.record,
      put.content
        ? serializePayload(put.content as { encoding: "bytes" | "text" | "json"; data: unknown })
        : undefined,
      put.meta,
    );
    void entry;

    const path = this.index.pathOf(put.record.id) ?? "/";
    // A rename or move is reported as "moved" and carries where it came from,
    // so a listener watching one folder knows to drop the node as well as add it.
    if (fromPath !== undefined) {
      this.emit({ type: "moved", id: put.record.id, path, fromPath, kind: put.record.kind });
    } else {
      this.emit({ type: change, id: put.record.id, path, kind: put.record.kind });
    }

    this.enqueue({ puts: [put], deletes: [] }, this.journal.pending());
  }

  private enqueue(batch: VfsCommitBatch, journalEntries: readonly VfsJournalEntry[]): void {
    this.queue = this.queue
      .then(() => this.backend.commit(batch))
      .then(() => {
        for (const put of batch.puts) {
          this.pendingContent.delete(put.record.id);
          this.pendingMeta.delete(put.record.id);
        }
        this.journal.settle(journalEntries);
      })
      .catch((error) => {
        // The journal keeps the entry, so the next start replays it. Surfacing
        // it here as well would mean every later queued commit rejected too.
        console.error("[vfs] a write could not be committed and stays journaled", error);
      });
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
  return error instanceof Error
    ? error.message
    : "The filesystem could not complete the operation.";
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

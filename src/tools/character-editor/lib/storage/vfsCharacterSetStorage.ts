/**
 * Character set storage, over the filesystem
 *
 * Satisfies `ICharacterSetStorage` exactly, so the twenty-odd places that
 * already speak that interface - the library hook, CRUD, notes, the import and
 * export wizards - keep working unchanged. What moves is where the bytes live.
 *
 * Two things the old store had to do itself and this does not:
 *
 * - **Name uniqueness.** The old store enforced it in code; the filesystem
 *   enforces it structurally, because two files in one folder cannot share a
 *   name.
 * - **User-owned fields on built-ins.** Pins, tags and notes were merged by
 *   hand on every built-in update. `setUserMeta` is the one write a read-only
 *   node accepts, and `seedBuiltin` carries them across.
 *
 * `getAll` returns whole sets, **payloads included**. An earlier version
 * returned metadata-only summaries on the grounds that the facets exist to
 * avoid reading a hundred ROMs to draw a hundred cards - which is true, and was
 * still wrong: the character editor's card draws its glyph strip from those
 * bytes, and the binary editor's cross-listing computes each ROM's file size
 * from them. Both went blank. Skipping the read needs a stored preview to skip
 * it *for*, and until there is one the bytes come back, in a single bulk read
 * rather than one per file.
 *
 * @module tools/character-editor/lib/storage/vfsCharacterSetStorage
 */

import { createLogger } from "@/core/lib/log";
import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import type { CharacterSetNote } from "@/core/lib/rom/types";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { VfsError, isVfsError } from "@/core/vfs/lib/errors";
import { joinPath } from "@/core/vfs/lib/path";
import {
  adoptLegacyCharacterSets,
  adoptedIdFor,
  browserLegacySource,
  type LegacyAdoptionOptions,
} from "@/tools/character-editor/lib/storage/legacyAdoption";
import type { VfsNode } from "@/core/vfs/lib/types";
import { createMemoryStorage, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { CharacterSetSaveWhere, ICharacterSetStorage } from "@/tools/character-editor/lib/storage/interfaces";
import {
  CHARACTER_SET_TOOL_ID,
  CHARACTER_SET_TYPE_ID,
  facetsFor,
  fileNameFor,
  metaFor,
  payloadFor,
  toSerialized,
  toSummary,
} from "@/tools/character-editor/lib/storage/vfsMapping";
import { CHARACTER_SETS_FOLDER } from "@/tools/character-editor/lib/storage/keys";
import { seedCharacterSets } from "@/tools/character-editor/lib/storage/seedCharacterSets";

const log = createLogger("character-editor");

export class VfsCharacterSetStorage implements ICharacterSetStorage {
  private fs: FileSystem | null = null;
  private opening: Promise<FileSystem> | null = null;

  /**
   * The record of what was adopted, for a file store that lasts only the
   * visit. The copies are gone with the tab, so nothing that outlasts it may
   * say they were made: the next visit would skip the user's sets for good.
   * Kept for as long as this storage is, so one visit adopts once.
   */
  private readonly visitRecord = createMemoryStorage();

  /**
   * Where the sets are held: the database, or memory for the visit in a
   * browser that has none. The library says so above its grid.
   */
  get backend(): "indexeddb" | "memory" {
    return (this.fs ?? this.provided)?.persistent === false ? "memory" : "indexeddb";
  }

  /**
   * @param provided Injected in tests; production opens the shared filesystem.
   * @param legacy Where an earlier release's sets are adopted from. Production
   * reads the browser's old stores; a storage given its own filesystem adopts
   * nothing unless it is told what from.
   */
  constructor(
    private readonly provided?: FileSystem,
    private readonly legacy: Pick<LegacyAdoptionOptions, "source" | "kvStorage"> | null = provided
      ? null
      : { source: browserLegacySource() },
  ) {}

  /**
   * Open, once.
   *
   * Every public method awaits this rather than assuming a caller has already
   * called it. The store this replaced did the same, and the binary editor's
   * character-ROM listing depends on it: that adapter calls `getAll` without
   * ever calling `initialize`, so a storage that only threw would silently show
   * the user an empty list.
   */
  async initialize(): Promise<void> {
    await this.ready();
  }

  private ready(): Promise<FileSystem> {
    this.opening ??= (async () => {
      const fs = this.provided ?? (await getFileSystem());
      // The tool's folder is created up front rather than on first save, so
      // the Files browser shows where character sets go before there are any.
      try {
        await fs.ensureFolder(CHARACTER_SETS_FOLDER);
      } catch (error) {
        // The folder is usable as soon as it is in the index. A commit that
        // failed - a full disk - must not keep the user from the sets they
        // already have; the next save reports the same failure where it matters.
        if (fs.stat(CHARACTER_SETS_FOLDER)?.kind !== "folder") throw error;
        log.warn("the Character ROMs folder could not be stored:", error);
      }
      this.fs = fs;
      return fs;
    })().catch((error: unknown) => {
      // A failed open must not be cached as a permanent failure - a blocked
      // upgrade resolves once the other tab closes.
      this.opening = null;
      throw error;
    });
    return this.opening;
  }

  /** Where the adoption is recorded: in the browser, or with a store that lasts the visit, in memory beside it. */
  private adoptionRecord(fs: FileSystem): IKeyValueStorage | undefined {
    return fs.persistent ? this.legacy?.kvStorage : this.visitRecord;
  }

  /**
   * Bundled and external sets, reconciled by version, then any sets an earlier
   * release saved outside the filesystem. Safe on every load.
   *
   * In that order, so an adopted set that shares a bundled set's name is the
   * one that gets a counter, and the bundled set keeps its path.
   */
  async seedProvidedContent(): Promise<void> {
    const fs = await this.ready();
    await seedCharacterSets(fs);
    if (!this.legacy) return;
    try {
      await adoptLegacyCharacterSets({
        ...this.legacy,
        kvStorage: this.adoptionRecord(fs),
        save: (set) => this.save(set),
        nameExists: (name) => this.nameExists(name),
      });
    } catch (error) {
      // The library is usable without them, and the next load tries again.
      log.error("sets saved by an earlier version could not be brought across:", error);
    }
  }

  // -------------------------------------------------------------------------
  // Reading
  // -------------------------------------------------------------------------

  /**
   * The id a set has as a file, for an id it may have had before.
   *
   * Until sets were files, a bundled set's id was its key in the bundle and a
   * saved set's id was whatever the old store gave it. Every link and bookmark
   * made on the published site carries one of those, and so do the binary
   * editor's "open in the character editor" and the export wizard's `ids=`.
   * The key is now the file's `builtinKey`, and adoption recorded which file
   * each saved set became. The set comes back under its id of today, so a
   * caller that goes on to save or snapshot works with that one.
   */
  private async currentIdFor(fs: FileSystem, id: string): Promise<string | null> {
    if (!id) return null;
    if (fs.statById(id)) return id;

    const bundled = (await this.nodes()).find((node) => node.builtinKey === id);
    if (bundled) return bundled.id;

    const adopted = this.legacy ? adoptedIdFor(id, this.adoptionRecord(fs)) : null;
    return adopted !== null && fs.statById(adopted) ? adopted : null;
  }

  async getById(id: string): Promise<SerializedCharacterSet | null> {
    const fs = await this.ready();
    const current = await this.currentIdFor(fs, id);
    if (current === null) return null;
    try {
      const file = await fs.readFileById(current);
      return toSerialized(file.node, file.meta, file.payload.data as Uint8Array);
    } catch (error) {
      if (isVfsError(error, "NOT_FOUND")) return null;
      throw error;
    }
  }

  /**
   * Every set, as summaries.
   *
   * The bulky half is batched with one `readMetaMany` rather than a read per
   * set, so a library of hundreds is two round trips and not hundreds.
   */
  async getAll(): Promise<SerializedCharacterSet[]> {
    return this.read(await this.nodes());
  }

  async count(): Promise<number> {
    return (await this.nodes()).length;
  }

  async isEmpty(): Promise<boolean> {
    return (await this.nodes()).length === 0;
  }

  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const fs = await this.ready();
    const node = fs.stat(joinPath(CHARACTER_SETS_FOLDER, fileNameFor(name)));
    return node !== null && node.id !== excludeId;
  }

  // -------------------------------------------------------------------------
  // Writing
  // -------------------------------------------------------------------------

  /**
   * Insert or update.
   *
   * A set already stored is written back to wherever it lives, including a
   * folder the user moved it to; a new one goes to the tool's folder. Renaming
   * through Save is a `rename`, so the node - and anything holding its id -
   * survives it.
   */
  async save(entity: SerializedCharacterSet, where: CharacterSetSaveWhere = {}): Promise<string> {
    const fs = await this.ready();
    const existing = entity.metadata.id ? fs.statById(entity.metadata.id) : null;
    const wanted = fileNameFor(entity.metadata.name);

    try {
      if (existing) {
        const renamed = existing.name === wanted ? existing : await fs.rename(existing.path, wanted);
        await fs.writeFile(renamed.path, payloadFor(entity), {
          typeId: CHARACTER_SET_TYPE_ID,
          toolId: CHARACTER_SET_TOOL_ID,
          facets: facetsFor(entity),
          meta: metaFor(entity),
        });
        await this.applyUserFields(renamed.path, entity, { notes: false });
        return renamed.id;
      }

      // `createOnly`: a set new to the library never replaces one already
      // there. Names fold case, and a share link chooses its own, so without
      // it saving "pet" would silently overwrite the user's "PET".
      // The tool's own folder is made if it is not there. One the user chose
      // is theirs: gone since the dialog showed it, the save is refused.
      const written = await fs.writeFile(
        joinPath(where.folder ?? CHARACTER_SETS_FOLDER, wanted),
        payloadFor(entity),
        {
          createOnly: true,
          typeId: CHARACTER_SET_TYPE_ID,
          toolId: CHARACTER_SET_TOOL_ID,
          createParents: where.folder === undefined,
          facets: facetsFor(entity),
          meta: metaFor(entity),
        },
      );
      await this.applyUserFields(written.path, entity, { notes: true });
      return written.id;
    } catch (error) {
      if (!isVfsError(error, "EXISTS")) throw error;
      throw new VfsError(
        "EXISTS",
        `A character set named "${entity.metadata.name.trim()}" already exists.`,
        error.target,
        error,
      );
    }
  }

  /** Save a copy under a new name, leaving the original untouched. */
  async saveAs(entity: SerializedCharacterSet, newName: string): Promise<string> {
    const copy: SerializedCharacterSet = {
      ...entity,
      metadata: { ...entity.metadata, id: "", name: newName, isBuiltIn: false },
    };
    return this.save(copy);
  }

  async delete(id: string): Promise<void> {
    const fs = await this.ready();
    const node = fs.statById(id);
    if (!node) return;
    await fs.remove(node.path);
  }

  /** Everything this tool wrote. Bundled content is re-seeded, not preserved. */
  async clear(): Promise<void> {
    const fs = await this.ready();
    for (const node of await this.nodes()) {
      // A read-only node refuses removal, so it is skipped rather than
      // throwing part-way through and leaving the library half cleared.
      if (node.readOnly) continue;
      await fs.remove(node.path);
    }
  }

  async togglePinned(id: string): Promise<boolean> {
    const fs = await this.ready();
    const node = await this.requireNode(id);
    const next = !node.isPinned;
    await fs.setUserMeta(node.path, { isPinned: next });
    return next;
  }

  // -------------------------------------------------------------------------
  // Notes
  // -------------------------------------------------------------------------

  async getNotes(id: string): Promise<CharacterSetNote[]> {
    const fs = await this.ready();
    const meta = await fs.readMeta(id);
    return meta.notes.map((note) => ({ ...note }));
  }

  async addNote(id: string, text: string): Promise<CharacterSetNote> {
    const node = await this.requireNode(id);
    const now = Date.now();
    const note: CharacterSetNote = {
      id: `note-${now}-${noteCounter()}`,
      text,
      createdAt: now,
      updatedAt: now,
    };

    const existing = await this.getNotes(id);
    await (await this.ready()).setUserMeta(node.path, { notes: [...existing, note] });
    return note;
  }

  async updateNote(id: string, noteId: string, text: string): Promise<CharacterSetNote> {
    const node = await this.requireNode(id);
    const existing = await this.getNotes(id);
    const found = existing.find((note) => note.id === noteId);
    if (!found) {
      // Without the note's id: nobody at the page typed it or can use it.
      throw new VfsError("NOT_FOUND", "That note is no longer on the character set.", node.path);
    }

    const updated: CharacterSetNote = { ...found, text, updatedAt: Date.now() };
    await (
      await this.ready()
    ).setUserMeta(node.path, {
      notes: existing.map((note) => (note.id === noteId ? updated : note)),
    });
    return updated;
  }

  async deleteNote(id: string, noteId: string): Promise<void> {
    const node = await this.requireNode(id);
    const existing = await this.getNotes(id);
    await (
      await this.ready()
    ).setUserMeta(node.path, {
      notes: existing.filter((note) => note.id !== noteId),
    });
  }

  // -------------------------------------------------------------------------
  // Search, filter, aggregate
  // -------------------------------------------------------------------------

  async getAvailableSizes(): Promise<{ width: number; height: number }[]> {
    const seen = new Map<string, { width: number; height: number }>();
    for (const node of await this.nodes()) {
      const width = node.facets.width;
      const height = node.facets.height;
      if (typeof width !== "number" || typeof height !== "number") continue;
      seen.set(`${width}x${height}`, { width, height });
    }
    return [...seen.values()].sort((a, b) => a.width - b.width || a.height - b.height);
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private async requireNode(id: string): Promise<VfsNode> {
    const node = (await this.ready()).statById(id);
    // The id is the error's target, for whoever handles it; the message is for whoever reads it.
    if (!node) throw new VfsError("NOT_FOUND", "That character set is no longer in the library.", id);
    return node;
  }

  /** Every character set. */
  private async nodes(): Promise<readonly VfsNode[]> {
    const fs = await this.ready();
    return fs.search({ typeIds: [CHARACTER_SET_TYPE_ID] }).nodes;
  }

  /**
   * Whole sets, payloads included.
   *
   * `getAll` returns the bytes because the callers draw from them: the library
   * card renders a glyph strip, and the binary editor's cross-listing reports a
   * file size. An earlier version of this returned metadata-only summaries and
   * both went blank - the cost of reading the ROMs is real, but it is the cost
   * the old store already paid, and skipping it needs a stored preview to skip
   * it *for*, which does not exist yet.
   *
   * One bulk read rather than one per file, so the price is a transaction, not
   * a hundred of them.
   */
  private async read(nodes: readonly VfsNode[]): Promise<SerializedCharacterSet[]> {
    const fs = await this.ready();
    const files = await fs.readFilesMany(nodes.map((node) => node.id));
    return nodes.map((node) => {
      const file = files.get(node.id);
      if (!file) return toSummary(node);
      return toSerialized(node, file.meta, file.payload.data as Uint8Array);
    });
  }

  /**
   * The fields a write does not carry.
   *
   * `writeFile` preserves `isPinned` and `tags` on an existing node and leaves
   * them empty on a new one, so the set's own record supplies them.
   *
   * Notes are different. They are edited through `addNote` and its siblings
   * while a set is open, so the copy an editor holds is stale by the time it
   * saves. A set already stored keeps the notes storage has; only a new node -
   * a copy, an import - takes them from the entity.
   */
  private async applyUserFields(
    path: string,
    entity: SerializedCharacterSet,
    options: { notes: boolean },
  ): Promise<void> {
    const { isPinned, tags } = entity.metadata;
    const notes = options.notes ? entity.metadata.notes : undefined;
    if (isPinned === undefined && tags === undefined && notes === undefined) return;

    await (
      await this.ready()
    ).setUserMeta(path, {
      ...(isPinned === undefined ? {} : { isPinned }),
      ...(tags === undefined ? {} : { tags }),
      ...(notes === undefined ? {} : { notes }),
    });
  }
}

/** Keeps two notes added in the same millisecond apart. */
let notes = 0;
function noteCounter(): number {
  notes += 1;
  return notes;
}

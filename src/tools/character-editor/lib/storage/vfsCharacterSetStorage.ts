/**
 * Character set storage, over the filesystem
 *
 * Satisfies `ICharacterSetStorage` exactly, so the twenty-odd places that
 * already speak that interface - the library hook, CRUD, notes, the import and
 * export wizards - keep working unchanged. What moves is where the bytes live.
 *
 * Three things the old store had to do itself and this does not:
 *
 * - **Filtering and aggregation.** `filterByManufacturers` and
 *   `getAvailableSystems` were scans over every stored set. They are index
 *   lookups now, so they cost what the answer costs rather than what the
 *   library holds.
 * - **Name uniqueness.** The old store enforced it in code; the filesystem
 *   enforces it structurally, because two files in one folder cannot share a
 *   name.
 * - **User-owned fields on built-ins.** Pins, tags and notes were merged by
 *   hand on every built-in update. `setUserMeta` is the one write a read-only
 *   node accepts, and `seedBuiltin` carries them across.
 *
 * The one visible difference: `getAll` returns **summaries**, with an empty
 * `binaryData`. Reading every ROM to list the library is exactly what the
 * facets exist to avoid, and nothing that lists ever needed the bytes. Anything
 * that does calls `getById`.
 *
 * @module tools/character-editor/lib/storage/vfsCharacterSetStorage
 */

import type { SerializedCharacterSet } from "@/core/lib/rom/types";
import type { CharacterSetNote } from "@/core/lib/rom/types";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { VfsError, isVfsError } from "@/core/vfs/lib/errors";
import { joinPath } from "@/core/vfs/lib/path";
import type { VfsFacetValue, VfsNode } from "@/core/vfs/lib/types";
import type { ICharacterSetStorage } from "@/tools/character-editor/lib/storage/interfaces";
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

export class VfsCharacterSetStorage implements ICharacterSetStorage {
  readonly backend = "indexeddb" as const;

  private fs: FileSystem | null = null;

  /** Injected in tests; production opens the shared filesystem. */
  constructor(private readonly provided?: FileSystem) {}

  async initialize(): Promise<void> {
    this.fs = this.provided ?? (await getFileSystem());
    // The tool's folder is created up front rather than on first save, so the
    // Files browser shows where character sets go before there are any.
    await this.fs.ensureFolder(CHARACTER_SETS_FOLDER);
  }

  /** Bundled and external sets, reconciled by version. Safe on every load. */
  async seedProvidedContent(): Promise<void> {
    await seedCharacterSets(this.require());
  }

  // -------------------------------------------------------------------------
  // Reading
  // -------------------------------------------------------------------------

  async getById(id: string): Promise<SerializedCharacterSet | null> {
    const fs = this.require();
    try {
      const file = await fs.readFileById(id);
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
    return this.summarise(this.nodes());
  }

  async count(): Promise<number> {
    return this.nodes().length;
  }

  async isEmpty(): Promise<boolean> {
    return this.nodes().length === 0;
  }

  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const fs = this.require();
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
  async save(entity: SerializedCharacterSet): Promise<string> {
    const fs = this.require();
    const existing = entity.metadata.id ? fs.statById(entity.metadata.id) : null;
    const wanted = fileNameFor(entity.metadata.name);

    if (existing) {
      const renamed = existing.name === wanted ? existing : await fs.rename(existing.path, wanted);
      await fs.writeFile(renamed.path, payloadFor(entity), {
        typeId: CHARACTER_SET_TYPE_ID,
        toolId: CHARACTER_SET_TOOL_ID,
        facets: facetsFor(entity),
        meta: metaFor(entity),
      });
      await this.applyUserFields(renamed.path, entity);
      return renamed.id;
    }

    const written = await fs.writeFile(
      joinPath(CHARACTER_SETS_FOLDER, wanted),
      payloadFor(entity),
      {
        typeId: CHARACTER_SET_TYPE_ID,
        toolId: CHARACTER_SET_TOOL_ID,
        createParents: true,
        facets: facetsFor(entity),
        meta: metaFor(entity),
      },
    );
    await this.applyUserFields(written.path, entity);
    return written.id;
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
    const fs = this.require();
    const node = fs.statById(id);
    if (!node) return;
    await fs.remove(node.path);
  }

  /** Everything this tool wrote. Bundled content is re-seeded, not preserved. */
  async clear(): Promise<void> {
    const fs = this.require();
    for (const node of this.nodes()) {
      // A read-only node refuses removal, so it is skipped rather than
      // throwing part-way through and leaving the library half cleared.
      if (node.readOnly) continue;
      await fs.remove(node.path);
    }
  }

  async togglePinned(id: string): Promise<boolean> {
    const fs = this.require();
    const node = this.requireNode(id);
    const next = !node.isPinned;
    await fs.setUserMeta(node.path, { isPinned: next });
    return next;
  }

  // -------------------------------------------------------------------------
  // Notes
  // -------------------------------------------------------------------------

  async getNotes(id: string): Promise<CharacterSetNote[]> {
    const fs = this.require();
    const meta = await fs.readMeta(id);
    return meta.notes.map((note) => ({ ...note }));
  }

  async addNote(id: string, text: string): Promise<CharacterSetNote> {
    const node = this.requireNode(id);
    const now = Date.now();
    const note: CharacterSetNote = {
      id: `note-${now}-${noteCounter()}`,
      text,
      createdAt: now,
      updatedAt: now,
    };

    const existing = await this.getNotes(id);
    await this.require().setUserMeta(node.path, { notes: [...existing, note] });
    return note;
  }

  async updateNote(id: string, noteId: string, text: string): Promise<CharacterSetNote> {
    const node = this.requireNode(id);
    const existing = await this.getNotes(id);
    const found = existing.find((note) => note.id === noteId);
    if (!found) {
      throw new VfsError("NOT_FOUND", `No note "${noteId}" on that character set.`, node.path);
    }

    const updated: CharacterSetNote = { ...found, text, updatedAt: Date.now() };
    await this.require().setUserMeta(node.path, {
      notes: existing.map((note) => (note.id === noteId ? updated : note)),
    });
    return updated;
  }

  async deleteNote(id: string, noteId: string): Promise<void> {
    const node = this.requireNode(id);
    const existing = await this.getNotes(id);
    await this.require().setUserMeta(node.path, {
      notes: existing.filter((note) => note.id !== noteId),
    });
  }

  // -------------------------------------------------------------------------
  // Search, filter, aggregate
  // -------------------------------------------------------------------------

  /**
   * Text search.
   *
   * The index matches on name; description and the metadata fields live off
   * the hot path, so they are matched over the summaries the index returned
   * rather than by widening what the index holds. Narrowing by type first is
   * what keeps that from being a scan of the whole filesystem.
   */
  async search(query: string): Promise<SerializedCharacterSet[]> {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return this.getAll();

    const all = await this.getAll();
    return all.filter((set) => matchesText(set, trimmed));
  }

  async filterBySize(
    width: number | null,
    height: number | null,
  ): Promise<SerializedCharacterSet[]> {
    const facets: Record<string, VfsFacetValue[]> = {};
    if (width !== null) facets.width = [width];
    if (height !== null) facets.height = [height];
    return this.summarise(this.nodes(facets));
  }

  async filterByManufacturers(manufacturers: string[]): Promise<SerializedCharacterSet[]> {
    if (manufacturers.length === 0) return this.getAll();
    return this.summarise(this.nodes({ manufacturer: manufacturers }));
  }

  async filterBySystems(systems: string[]): Promise<SerializedCharacterSet[]> {
    if (systems.length === 0) return this.getAll();
    return this.summarise(this.nodes({ system: systems }));
  }

  async getAvailableSizes(): Promise<{ width: number; height: number }[]> {
    const seen = new Map<string, { width: number; height: number }>();
    for (const node of this.nodes()) {
      const width = node.facets.width;
      const height = node.facets.height;
      if (typeof width !== "number" || typeof height !== "number") continue;
      seen.set(`${width}x${height}`, { width, height });
    }
    return [...seen.values()].sort((a, b) => a.width - b.width || a.height - b.height);
  }

  async getAvailableManufacturers(): Promise<string[]> {
    return this.distinct("manufacturer");
  }

  async getAvailableSystems(): Promise<string[]> {
    return this.distinct("system");
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private require(): FileSystem {
    if (!this.fs) {
      throw new VfsError("UNAVAILABLE", "The character set storage was not initialised.");
    }
    return this.fs;
  }

  private requireNode(id: string): VfsNode {
    const node = this.require().statById(id);
    if (!node) throw new VfsError("NOT_FOUND", `No character set with id "${id}".`, id);
    return node;
  }

  /** Every character set, optionally narrowed by facet. Type first, always. */
  private nodes(facets?: Record<string, VfsFacetValue[]>): readonly VfsNode[] {
    return this.require().search({ typeIds: [CHARACTER_SET_TYPE_ID], facets }).nodes;
  }

  private async summarise(nodes: readonly VfsNode[]): Promise<SerializedCharacterSet[]> {
    const metas = await this.require().readMetaMany(nodes.map((node) => node.id));
    return nodes.map((node) => toSummary(node, metas.get(node.id)));
  }

  private distinct(facet: string): string[] {
    const values = new Set<string>();
    for (const node of this.nodes()) {
      const value = node.facets[facet];
      if (typeof value === "string" && value) values.add(value);
    }
    return [...values].sort((a, b) => a.localeCompare(b));
  }

  /**
   * The fields a write does not carry.
   *
   * `writeFile` preserves `isPinned` and `tags` on an existing node and leaves
   * them empty on a new one, and it never touches notes. Applying them after
   * the write is what keeps a set's own record the source of truth for them.
   */
  private async applyUserFields(path: string, entity: SerializedCharacterSet): Promise<void> {
    const { isPinned, tags, notes } = entity.metadata;
    if (isPinned === undefined && tags === undefined && notes === undefined) return;

    await this.require().setUserMeta(path, {
      ...(isPinned === undefined ? {} : { isPinned }),
      ...(tags === undefined ? {} : { tags }),
      ...(notes === undefined ? {} : { notes }),
    });
  }
}

function matchesText(set: SerializedCharacterSet, query: string): boolean {
  const { metadata } = set;
  return [
    metadata.name,
    metadata.description,
    metadata.source,
    metadata.manufacturer,
    metadata.system,
    metadata.chip,
    metadata.locale,
  ].some((field) => field?.toLowerCase().includes(query));
}

/** Keeps two notes added in the same millisecond apart. */
let notes = 0;
function noteCounter(): number {
  notes += 1;
  return notes;
}

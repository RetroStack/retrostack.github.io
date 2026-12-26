/**
 * Character ROM Editor - Storage Interfaces
 *
 * Defines interfaces for storage abstraction to enable dependency injection
 * and testing without browser APIs (localStorage, IndexedDB).
 */

import type {
  SerializedCharacterSet,
  CharacterSetConfig,
  Character,
  CharacterSetNote,
} from "@/tools/character-editor/lib/types";
import type { SnapshotBase, ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";
import type { IEntityStorageExtended } from "@/core/lib/storage/entityStorageInterface";

/** Where a character set that is new to the library is saved. */
export interface CharacterSetSaveWhere {
  /** The path of an existing folder in Files. The tool's own folder when left out. */
  folder?: string;
}

/**
 * Character set storage interface (IndexedDB abstraction)
 *
 * Provides async CRUD operations for character sets. The real implementation
 * uses IndexedDB with localStorage fallback, but tests can use in-memory storage.
 *
 * Extends IEntityStorageExtended with character-editor-specific methods.
 */
export interface ICharacterSetStorage extends IEntityStorageExtended<SerializedCharacterSet> {
  /** Which backend holds the data once initialised; absent for in-memory doubles */
  readonly backend?: "indexeddb" | "localstorage" | "memory";

  /**
   * Insert or update. `where.folder` is the folder a set new to the library is
   * written into, where Save As asked for one; a set already stored stays
   * where it is. A store without folders takes no notice of it.
   */
  save(entity: SerializedCharacterSet, where?: CharacterSetSaveWhere): Promise<string>;

  // Inherited from IEntityStorageExtended:
  // - initialize(): Promise<void>
  // - getById(id: string): Promise<SerializedCharacterSet | null>
  // - save(entity: SerializedCharacterSet): Promise<string>
  //     The id returned is the one to use from then on. A set new to the
  //     library is stored under an id storage assigns, not the one it came
  //     with; and it is refused, never merged, when its name is taken.
  // - saveAs(entity: SerializedCharacterSet, newName: string): Promise<string>
  // - delete(id: string): Promise<void>
  // - clear(): Promise<void>
  // - getAll(): Promise<SerializedCharacterSet[]>
  // - togglePinned(id: string): Promise<boolean>
  // - nameExists(name: string, excludeId?: string): Promise<boolean>
  // - count(): Promise<number>
  // - isEmpty(): Promise<boolean>

  /**
   * Bring the bundled and external sets in, or bring them up to date.
   *
   * Optional, because a test double has no provided content to reconcile. The
   * library calls it when the implementation offers it - which is how the
   * reconciliation that used to be written out in the hook moved into the
   * storage that actually knows how to do it.
   */
  seedProvidedContent?(): Promise<void>;

  // Notes operations (user-owned, modifiable on any set including built-in)
  /** Add a note to a character set, returns the created note */
  addNote(id: string, text: string): Promise<CharacterSetNote>;
  /** Update a note's text, returns updated note */
  updateNote(id: string, noteId: string, text: string): Promise<CharacterSetNote>;
  /** Delete a note from a character set */
  deleteNote(id: string, noteId: string): Promise<void>;
  /** Get all notes for a character set */
  getNotes(id: string): Promise<CharacterSetNote[]>;

  // Searching and filtering are done over the loaded list, by the functions
  // in lib/library/filters.ts; storage only answers which sizes there are.
  /** Get unique sizes available in the library */
  getAvailableSizes(): Promise<{ width: number; height: number }[]>;
}

/**
 * Snapshot data structure
 * Extends SnapshotBase for compatibility with shared hooks
 */
export interface Snapshot extends SnapshotBase {
  /** ID of the character set this snapshot belongs to */
  characterSetId: string;
  /** Binary data as base64 */
  binaryData: string;
  /** Character set config at time of snapshot */
  config: CharacterSetConfig;
  /** Number of characters in the snapshot */
  characterCount: number;
}

/**
 * Snapshot storage interface
 *
 * Provides async operations for snapshot management. Snapshots are named
 * versions of character sets that users can create and restore.
 * Extends base interface with character-editor-specific naming.
 */
export interface ISnapshotStorage extends ISnapshotStorageBase<Snapshot> {
  // Base interface methods are inherited:
  // - save, getForEntity, getById, delete, deleteAllForEntity, rename
  // - getCount, isAtCapacity, getMaxSnapshots

  // Character-editor-specific method aliases
  /** Alias for getForEntity with character-set-specific naming */
  getForCharacterSet(characterSetId: string): Promise<Snapshot[]>;
  /** Alias for deleteAllForEntity with character-set-specific naming */
  deleteAllForCharacterSet(characterSetId: string): Promise<void>;
}

/**
 * Factory function type for creating snapshot from characters
 * This is a pure function, not storage-dependent
 */
export type CreateSnapshotFn = (
  characterSetId: string,
  name: string,
  characters: Character[],
  config: CharacterSetConfig,
) => Snapshot;

/**
 * Factory function type for restoring characters from snapshot
 * This is a pure function, not storage-dependent
 */
export type RestoreSnapshotFn = (snapshot: Snapshot) => Character[];

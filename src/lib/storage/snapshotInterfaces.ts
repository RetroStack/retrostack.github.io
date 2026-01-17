/**
 * Generic Snapshot Storage Interfaces
 *
 * Base interfaces for snapshot storage across tools.
 * Snapshots are named point-in-time saves of an entity's data
 * that users can create and restore.
 *
 * @module lib/storage/snapshotInterfaces
 */

/**
 * Base snapshot data structure
 *
 * All tool-specific snapshots should extend this interface
 * with their own data fields. The entity ID field can have
 * tool-specific naming (e.g., characterSetId, documentId).
 */
export interface SnapshotBase {
  /** Unique snapshot ID */
  id: string;
  /** User-provided name for the snapshot */
  name: string;
  /** When the snapshot was created (timestamp) */
  createdAt: number;
}

/**
 * Generic snapshot storage interface
 *
 * Provides async operations for snapshot management. Tool-specific
 * implementations extend this with typed methods.
 *
 * @template TSnapshot - The snapshot type, must extend SnapshotBase
 */
export interface ISnapshotStorageBase<TSnapshot extends SnapshotBase> {
  /** Save a snapshot */
  save(snapshot: TSnapshot): Promise<void>;

  /** Get all snapshots for an entity, sorted by created date (newest first) */
  getForEntity(entityId: string): Promise<TSnapshot[]>;

  /** Get a snapshot by ID */
  getById(id: string): Promise<TSnapshot | null>;

  /** Delete a snapshot by ID */
  delete(id: string): Promise<void>;

  /** Delete all snapshots for an entity */
  deleteAllForEntity(entityId: string): Promise<void>;

  /** Rename a snapshot */
  rename(id: string, newName: string): Promise<void>;

  /** Get snapshot count for an entity */
  getCount(entityId: string): Promise<number>;

  /** Check if snapshots are at capacity for an entity */
  isAtCapacity(entityId: string): Promise<boolean>;

  /** Get maximum snapshots allowed per entity */
  getMaxSnapshots(): number;
}

/**
 * Base auto-save data structure
 *
 * All tool-specific auto-save data should extend this interface.
 */
export interface AutoSaveDataBase {
  /** ID of the entity being auto-saved */
  entityId: string;
  /** Timestamp of the auto-save */
  timestamp: number;
  /** Whether the data was dirty (had unsaved changes) when saved */
  isDirty: boolean;
}

/**
 * Generic auto-save storage interface (sync)
 *
 * Provides operations for auto-save functionality. Uses key-value storage
 * under the hood but provides a typed interface for auto-save data.
 *
 * @deprecated Use IAsyncAutoSaveStorageBase for new code
 * @template TAutoSaveData - The auto-save data type, must extend AutoSaveDataBase
 */
export interface IAutoSaveStorageBase<TAutoSaveData extends AutoSaveDataBase> {
  /** Check if auto-save data exists */
  hasAutoSave(): boolean;

  /** Get auto-saved data */
  get(): TAutoSaveData | null;

  /** Save auto-save data */
  save(data: TAutoSaveData): void;

  /** Clear auto-save data */
  clear(): void;

  /** Get auto-save timestamp */
  getTimestamp(): number | null;
}

/**
 * Generic async auto-save storage interface
 *
 * Provides async operations for auto-save functionality. This interface
 * is preferred over IAutoSaveStorageBase as it allows migration to
 * IndexedDB or remote storage in the future.
 *
 * @template TAutoSaveData - The auto-save data type, must extend AutoSaveDataBase
 */
export interface IAsyncAutoSaveStorageBase<TAutoSaveData extends AutoSaveDataBase> {
  /** Check if auto-save data exists */
  hasAutoSave(): Promise<boolean>;

  /** Get auto-saved data */
  get(): Promise<TAutoSaveData | null>;

  /** Save auto-save data */
  save(data: TAutoSaveData): Promise<void>;

  /** Clear auto-save data */
  clear(): Promise<void>;

  /** Get auto-save timestamp */
  getTimestamp(): Promise<number | null>;
}

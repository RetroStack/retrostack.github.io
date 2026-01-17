/**
 * Generic Entity Storage Interface
 *
 * Base interface for entity storage across tools. Provides common CRUD
 * operations that all tool-specific storage implementations should support.
 *
 * Tools extend this with their own specific methods.
 *
 * @module lib/storage/entityStorageInterface
 */

/**
 * Base entity storage interface
 *
 * Provides the minimal CRUD operations that all entity storage implementations
 * should support. Tools extend this with additional methods specific to their needs.
 *
 * @template TEntity - The entity type being stored
 * @template TId - The entity ID type (defaults to string)
 *
 * @example
 * ```typescript
 * // Character editor extends with character-specific methods
 * interface ICharacterSetStorage extends IEntityStorageBase<SerializedCharacterSet> {
 *   togglePinned(id: string): Promise<boolean>;
 *   search(query: string): Promise<SerializedCharacterSet[]>;
 *   // ... more character-specific methods
 * }
 *
 * // Binary editor extends with binary-specific methods
 * interface IBinaryDocumentStorage extends IEntityStorageBase<BinaryDocument> {
 *   getAllMetadata(): Promise<BinaryDocumentMetadata[]>;
 *   getStorageSize(): Promise<number>;
 *   // ... more binary-specific methods
 * }
 * ```
 */
export interface IEntityStorageBase<TEntity, TId = string> {
  /**
   * Initialize the storage (open database, run migrations, etc.)
   * Should be called before any other operations.
   */
  initialize(): Promise<void>;

  /**
   * Get an entity by ID
   *
   * @param id - The entity ID
   * @returns The entity if found, null otherwise
   */
  getById(id: TId): Promise<TEntity | null>;

  /**
   * Save (insert or update) an entity
   *
   * @param entity - The entity to save
   * @returns The entity ID
   */
  save(entity: TEntity): Promise<TId>;

  /**
   * Delete an entity by ID
   *
   * @param id - The entity ID to delete
   */
  delete(id: TId): Promise<void>;

  /**
   * Clear all data (primarily for testing)
   */
  clear(): Promise<void>;
}

/**
 * Extended entity storage interface with common optional operations
 *
 * Provides additional operations that many tools need but aren't strictly required.
 * Tools can extend this instead of IEntityStorageBase if they need these features.
 *
 * @template TEntity - The entity type being stored
 * @template TId - The entity ID type (defaults to string)
 */
export interface IEntityStorageExtended<TEntity, TId = string>
  extends IEntityStorageBase<TEntity, TId> {
  /**
   * Get all entities
   *
   * @returns Array of all entities
   */
  getAll(): Promise<TEntity[]>;

  /**
   * Save as a new entity with a different name
   *
   * @param entity - The entity to copy
   * @param newName - The new name for the copy
   * @returns The new entity ID
   */
  saveAs(entity: TEntity, newName: string): Promise<TId>;

  /**
   * Toggle the pinned state of an entity
   *
   * @param id - The entity ID
   * @returns The new pinned state
   */
  togglePinned(id: TId): Promise<boolean>;

  /**
   * Check if an entity with the given name exists
   *
   * @param name - The name to check
   * @param excludeId - Optional ID to exclude from check (for rename operations)
   * @returns True if name exists
   */
  nameExists(name: string, excludeId?: TId): Promise<boolean>;

  /**
   * Get count of entities
   *
   * @returns Number of entities
   */
  count(): Promise<number>;

  /**
   * Check if storage is empty
   *
   * @returns True if no entities exist
   */
  isEmpty(): Promise<boolean>;
}

/**
 * Type helper to get the entity ID type from an entity storage interface
 */
export type EntityIdType<T> = T extends IEntityStorageBase<unknown, infer TId>
  ? TId
  : string;

/**
 * Type helper to get the entity type from an entity storage interface
 */
export type EntityType<T> = T extends IEntityStorageBase<infer TEntity, unknown>
  ? TEntity
  : unknown;

/**
 * Storage Factory with Automatic Fallback
 *
 * Provides factory functions that create storage instances with automatic
 * fallback from IndexedDB to localStorage when IndexedDB is unavailable.
 *
 * This makes the storage backend transparent to consuming code - they just
 * use the storage interface without knowing which backend is active.
 *
 * @module lib/storage/storageFactory
 */

import type { IEntityStorageExtended } from "./entityStorageInterface";
import type { IKeyValueStorage } from "./interfaces";
import { createLocalStorageWrapper } from "./interfaces";
import {
  LocalStorageEntityStorage,
  type LocalStorageEntityConfig,
} from "./localStorageEntityStorage";
import { isIndexedDBAvailable } from "./database";

// =============================================================================
// Types
// =============================================================================

/**
 * Storage backend type
 */
export type StorageBackendType = "indexeddb" | "localstorage";

/**
 * Result of storage creation with metadata about which backend was used
 */
export interface StorageCreationResult<TStorage> {
  /** The created storage instance */
  storage: TStorage;
  /** Which backend is being used */
  backend: StorageBackendType;
}

/**
 * Options for creating entity storage with fallback
 */
export interface EntityStorageFactoryOptions<TEntity, TStorage extends IEntityStorageExtended<TEntity, string>> {
  /** Configuration for localStorage fallback */
  localStorageConfig: LocalStorageEntityConfig<TEntity>;

  /**
   * Factory function to create the IndexedDB storage implementation.
   * This is called lazily only when IndexedDB is available.
   */
  createIndexedDBStorage: () => TStorage;

  /** Optional key-value storage for testing localStorage fallback */
  kvStorage?: IKeyValueStorage;

  /**
   * If true, will try IndexedDB even if isIndexedDBAvailable returns false.
   * Useful for testing IndexedDB initialization failures.
   * @default false
   */
  forceIndexedDB?: boolean;
}

// =============================================================================
// Storage Backend Detection
// =============================================================================

/**
 * Determine which storage backend to use
 *
 * @returns The recommended storage backend type
 */
export function detectStorageBackend(): StorageBackendType {
  if (isIndexedDBAvailable()) {
    return "indexeddb";
  }
  return "localstorage";
}

// =============================================================================
// Entity Storage Factory
// =============================================================================

/**
 * Create entity storage with automatic IndexedDB -> localStorage fallback
 *
 * This factory function:
 * 1. Checks if IndexedDB is available
 * 2. If yes, creates and initializes the IndexedDB storage
 * 3. If IndexedDB fails or is unavailable, creates localStorage storage
 * 4. Returns the storage along with metadata about which backend was used
 *
 * @param options - Factory options including configs and storage creator
 * @returns Promise resolving to the created storage with backend metadata
 *
 * @example
 * ```typescript
 * const result = await createEntityStorageWithFallback({
 *   localStorageConfig: characterEditorConfig,
 *   createIndexedDBStorage: () => new CharacterStorage(),
 * });
 *
 * console.log(`Using ${result.backend} storage`);
 * const entities = await result.storage.getAll();
 * ```
 */
export async function createEntityStorageWithFallback<
  TEntity,
  TStorage extends IEntityStorageExtended<TEntity, string>
>(
  options: EntityStorageFactoryOptions<TEntity, TStorage>
): Promise<StorageCreationResult<IEntityStorageExtended<TEntity, string>>> {
  const {
    localStorageConfig,
    createIndexedDBStorage,
    kvStorage,
    forceIndexedDB = false,
  } = options;

  // Check if we should try IndexedDB
  const shouldTryIndexedDB = forceIndexedDB || isIndexedDBAvailable();

  if (shouldTryIndexedDB) {
    try {
      // Create IndexedDB storage
      const idbStorage = createIndexedDBStorage();

      // Try to initialize it
      await idbStorage.initialize();

      console.log(
        `[Storage] Using IndexedDB for ${localStorageConfig.toolName}`
      );

      return {
        storage: idbStorage,
        backend: "indexeddb",
      };
    } catch (error) {
      // IndexedDB initialization failed, fall back to localStorage
      console.warn(
        `[Storage] IndexedDB initialization failed for ${localStorageConfig.toolName}, falling back to localStorage:`,
        error
      );
    }
  }

  // Create localStorage fallback
  const lsStorage = new LocalStorageEntityStorage<TEntity>(
    localStorageConfig,
    kvStorage ?? createLocalStorageWrapper()
  );

  await lsStorage.initialize();

  console.log(
    `[Storage] Using localStorage fallback for ${localStorageConfig.toolName}`
  );

  return {
    storage: lsStorage,
    backend: "localstorage",
  };
}

/**
 * Create entity storage (simplified version without metadata)
 *
 * Same as createEntityStorageWithFallback but returns just the storage
 * instance without the backend metadata.
 *
 * @param options - Factory options
 * @returns Promise resolving to the created storage
 */
export async function createEntityStorage<
  TEntity,
  TStorage extends IEntityStorageExtended<TEntity, string>
>(
  options: EntityStorageFactoryOptions<TEntity, TStorage>
): Promise<IEntityStorageExtended<TEntity, string>> {
  const result = await createEntityStorageWithFallback(options);
  return result.storage;
}

// =============================================================================
// Storage Utilities
// =============================================================================

/**
 * Check if the storage is using localStorage fallback
 *
 * @param storage - Storage instance to check
 * @returns True if using localStorage fallback
 */
export function isLocalStorageFallback<TEntity>(
  storage: IEntityStorageExtended<TEntity, string>
): storage is LocalStorageEntityStorage<TEntity> {
  return storage instanceof LocalStorageEntityStorage;
}

/**
 * Get storage backend type from an instance
 *
 * @param storage - Storage instance to check
 * @returns The backend type
 */
export function getStorageBackendType<TEntity>(
  storage: IEntityStorageExtended<TEntity, string>
): StorageBackendType {
  if (storage instanceof LocalStorageEntityStorage) {
    return "localstorage";
  }
  return "indexeddb";
}

/**
 * Binary ROM Editor - Storage Interfaces
 *
 * Interfaces for dependency injection in storage operations.
 * Allows for easy testing with mock implementations.
 */

import type {
  BinaryDocument,
  BinaryDocumentMetadata,
  SerializedBinaryDocument,
  DisplaySettings,
  Bookmark,
  RomTemplate,
  SearchQuery,
} from "@/tools/binary-editor/lib/types";

// Re-export shared storage interfaces
export type { IKeyValueStorage, IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
export {
  createLocalStorageWrapper,
  createMemoryStorage,
  createAsyncLocalStorageWrapper,
  createAsyncMemoryStorage,
  asyncLocalStorage,
} from "@/core/lib/storage/interfaces";
export type {
  SnapshotBase,
  ISnapshotStorageBase,
  AutoSaveDataBase,
  IAutoSaveStorageBase,
} from "@/core/lib/storage/snapshotInterfaces";
export type { IEntityStorageBase } from "@/core/lib/storage/entityStorageInterface";

// Import for local use in this file
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { IEntityStorageBase } from "@/core/lib/storage/entityStorageInterface";

// =============================================================================
// Document Storage Interface
// =============================================================================

/**
 * Storage interface for binary documents (IndexedDB abstraction)
 *
 * Extends IEntityStorageBase with binary-editor-specific methods.
 */
export interface IBinaryDocumentStorage extends IEntityStorageBase<BinaryDocument> {
  // Inherited from IEntityStorageBase:
  // - initialize(): Promise<void>
  // - getById(id: string): Promise<BinaryDocument | null>
  // - save(document: BinaryDocument): Promise<string>
  // - delete(id: string): Promise<void>
  // - clear(): Promise<void>

  // Binary-editor-specific methods:

  /**
   * Get all document metadata (without binary data)
   */
  getAllMetadata(): Promise<BinaryDocumentMetadata[]>;

  /**
   * Get serialized document by ID (binary as Base64)
   */
  getSerializedById(id: string): Promise<SerializedBinaryDocument | null>;

  /**
   * Save as a new document with a different name
   * @returns The new document ID
   */
  saveAs(document: BinaryDocument, newName: string): Promise<string>;

  /**
   * Check if a document exists
   */
  exists(id: string): Promise<boolean>;

  /**
   * Get total storage size in bytes
   */
  getStorageSize(): Promise<number>;
}

// =============================================================================
// Settings Storage Interface (Async)
// =============================================================================

/**
 * Async storage interface for editor settings
 *
 * All methods are async to allow for future migration to IndexedDB or remote storage.
 */
export interface ISettingsStorage {
  /**
   * Get display settings
   */
  getDisplaySettings(): Promise<DisplaySettings | null>;

  /**
   * Save display settings
   */
  setDisplaySettings(settings: DisplaySettings): Promise<void>;

  /**
   * Get recent files list
   */
  getRecentFiles(): Promise<BinaryDocumentMetadata[]>;

  /**
   * Add a file to recent files
   */
  addRecentFile(metadata: BinaryDocumentMetadata): Promise<void>;

  /**
   * Remove a file from recent files
   */
  removeRecentFile(id: string): Promise<void>;

  /**
   * Clear recent files
   */
  clearRecentFiles(): Promise<void>;

  /**
   * Get search history
   */
  getSearchHistory(): Promise<SearchQuery[]>;

  /**
   * Add to search history
   */
  addSearchHistory(query: SearchQuery): Promise<void>;

  /**
   * Clear search history
   */
  clearSearchHistory(): Promise<void>;

  /**
   * Get user-defined templates
   */
  getUserTemplates(): Promise<RomTemplate[]>;

  /**
   * Save user-defined templates
   */
  setUserTemplates(templates: RomTemplate[]): Promise<void>;
}

// =============================================================================
// Bookmark Storage Interface
// =============================================================================

/**
 * Async storage interface for bookmarks
 *
 * All methods are async to allow for future migration to IndexedDB or remote storage.
 */
export interface IBookmarkStorage {
  /**
   * Get all bookmarks for a document
   */
  getBookmarks(documentId: string): Promise<Bookmark[]>;

  /**
   * Save bookmarks for a document
   */
  setBookmarks(documentId: string, bookmarks: Bookmark[]): Promise<void>;

  /**
   * Add a bookmark
   */
  addBookmark(documentId: string, bookmark: Bookmark): Promise<void>;

  /**
   * Remove a bookmark
   */
  removeBookmark(documentId: string, bookmarkId: string): Promise<void>;

  /**
   * Update a bookmark
   */
  updateBookmark(documentId: string, bookmark: Bookmark): Promise<void>;

  /**
   * Clear all bookmarks for a document
   */
  clearBookmarks(documentId: string): Promise<void>;
}

// =============================================================================
// Auto-Save Storage Interface
// =============================================================================

/**
 * Auto-save data structure
 */
export interface AutoSaveData {
  documentId: string;
  binaryData: string; // Base64 encoded
  metadata: BinaryDocumentMetadata;
  regions: import("@/tools/binary-editor/lib/types").Region[];
  bookmarks: Bookmark[];
  timestamp: number;
}

/**
 * Async storage interface for auto-save functionality
 *
 * All methods are async to allow for future migration to IndexedDB or remote storage.
 */
export interface IAutoSaveStorage {
  /**
   * Check if auto-save data exists
   */
  hasAutoSave(): Promise<boolean>;

  /**
   * Get auto-saved data
   */
  getAutoSave(): Promise<AutoSaveData | null>;

  /**
   * Save auto-save data
   */
  setAutoSave(data: AutoSaveData): Promise<void>;

  /**
   * Clear auto-save data
   */
  clearAutoSave(): Promise<void>;

  /**
   * Get auto-save timestamp
   */
  getAutoSaveTimestamp(): Promise<number | null>;
}

// =============================================================================
// Combined Storage Interface
// =============================================================================

/**
 * Combined storage interface for all binary editor storage needs
 */
export interface IBinaryEditorStorage {
  documents: IBinaryDocumentStorage;
  settings: ISettingsStorage;
  bookmarks: IBookmarkStorage;
  autoSave: IAutoSaveStorage;
}

// =============================================================================
// Storage Options for Hooks
// =============================================================================

// Import for local use
import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";

/**
 * Options for hooks that use storage
 */
export interface StorageOptions {
  /** Key-value storage (defaults to localStorage) - deprecated, use asyncKvStorage */
  kvStorage?: IKeyValueStorage;
  /** Async key-value storage (defaults to async localStorage wrapper) */
  asyncKvStorage?: IAsyncKeyValueStorage;
  /** Document storage (defaults to IndexedDB implementation) */
  documentStorage?: IBinaryDocumentStorage;
}

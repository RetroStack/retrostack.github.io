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
} from "../types";

// =============================================================================
// Key-Value Storage Interface
// =============================================================================

/**
 * Generic key-value storage interface (localStorage abstraction)
 */
export interface IKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Create a localStorage wrapper that implements IKeyValueStorage
 */
export function createLocalStorageWrapper(): IKeyValueStorage {
  return {
    getItem: (key: string) => localStorage.getItem(key),
    setItem: (key: string, value: string) => localStorage.setItem(key, value),
    removeItem: (key: string) => localStorage.removeItem(key),
  };
}

// =============================================================================
// Document Storage Interface
// =============================================================================

/**
 * Storage interface for binary documents (IndexedDB abstraction)
 */
export interface IBinaryDocumentStorage {
  /**
   * Initialize the storage (create database/stores if needed)
   */
  initialize(): Promise<void>;

  /**
   * Get all document metadata (without binary data)
   */
  getAllMetadata(): Promise<BinaryDocumentMetadata[]>;

  /**
   * Get a document by ID (includes binary data)
   */
  getById(id: string): Promise<BinaryDocument | null>;

  /**
   * Get serialized document by ID (binary as Base64)
   */
  getSerializedById(id: string): Promise<SerializedBinaryDocument | null>;

  /**
   * Save a document (insert or update)
   * @returns The document ID
   */
  save(document: BinaryDocument): Promise<string>;

  /**
   * Save as a new document with a different name
   * @returns The new document ID
   */
  saveAs(document: BinaryDocument, newName: string): Promise<string>;

  /**
   * Delete a document by ID
   */
  delete(id: string): Promise<void>;

  /**
   * Delete all documents
   */
  clear(): Promise<void>;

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
// Settings Storage Interface
// =============================================================================

/**
 * Storage interface for editor settings
 */
export interface ISettingsStorage {
  /**
   * Get display settings
   */
  getDisplaySettings(): DisplaySettings | null;

  /**
   * Save display settings
   */
  setDisplaySettings(settings: DisplaySettings): void;

  /**
   * Get recent files list
   */
  getRecentFiles(): BinaryDocumentMetadata[];

  /**
   * Add a file to recent files
   */
  addRecentFile(metadata: BinaryDocumentMetadata): void;

  /**
   * Remove a file from recent files
   */
  removeRecentFile(id: string): void;

  /**
   * Clear recent files
   */
  clearRecentFiles(): void;

  /**
   * Get search history
   */
  getSearchHistory(): SearchQuery[];

  /**
   * Add to search history
   */
  addSearchHistory(query: SearchQuery): void;

  /**
   * Clear search history
   */
  clearSearchHistory(): void;

  /**
   * Get user-defined templates
   */
  getUserTemplates(): RomTemplate[];

  /**
   * Save user-defined templates
   */
  setUserTemplates(templates: RomTemplate[]): void;
}

// =============================================================================
// Bookmark Storage Interface
// =============================================================================

/**
 * Storage interface for bookmarks
 */
export interface IBookmarkStorage {
  /**
   * Get all bookmarks for a document
   */
  getBookmarks(documentId: string): Bookmark[];

  /**
   * Save bookmarks for a document
   */
  setBookmarks(documentId: string, bookmarks: Bookmark[]): void;

  /**
   * Add a bookmark
   */
  addBookmark(documentId: string, bookmark: Bookmark): void;

  /**
   * Remove a bookmark
   */
  removeBookmark(documentId: string, bookmarkId: string): void;

  /**
   * Update a bookmark
   */
  updateBookmark(documentId: string, bookmark: Bookmark): void;

  /**
   * Clear all bookmarks for a document
   */
  clearBookmarks(documentId: string): void;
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
  regions: import("../types").Region[];
  bookmarks: Bookmark[];
  timestamp: number;
}

/**
 * Storage interface for auto-save functionality
 */
export interface IAutoSaveStorage {
  /**
   * Check if auto-save data exists
   */
  hasAutoSave(): boolean;

  /**
   * Get auto-saved data
   */
  getAutoSave(): AutoSaveData | null;

  /**
   * Save auto-save data
   */
  setAutoSave(data: AutoSaveData): void;

  /**
   * Clear auto-save data
   */
  clearAutoSave(): void;

  /**
   * Get auto-save timestamp
   */
  getAutoSaveTimestamp(): number | null;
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

/**
 * Options for hooks that use storage
 */
export interface StorageOptions {
  /** Key-value storage (defaults to localStorage) */
  kvStorage?: IKeyValueStorage;
  /** Document storage (defaults to IndexedDB implementation) */
  documentStorage?: IBinaryDocumentStorage;
}

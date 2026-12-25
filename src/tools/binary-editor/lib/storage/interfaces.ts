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
  RomTemplate,
  SearchQuery,
} from "@/tools/binary-editor/lib/types";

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

/** A document the editor opened, as the recent list keeps it. */
export interface RecentFile {
  id: string;
  name: string;
  /** Epoch milliseconds */
  openedAt: number;
}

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
   * Get recent files list, the latest opened first
   */
  getRecentFiles(): Promise<RecentFile[]>;

  /**
   * Add a file to recent files, or move it to the front
   */
  addRecentFile(id: string, name: string): Promise<void>;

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

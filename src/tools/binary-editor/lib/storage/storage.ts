/**
 * Binary Editor Storage Implementation
 *
 * Provides simple storage implementations for the binary editor.
 * Uses localStorage for settings and the shared IndexedDB for documents.
 *
 * @module lib/binary-editor/storage/storage
 */

import type { BinaryDocument, DisplaySettings, SerializedBinaryDocument, BinaryDocumentMetadata } from "../types";
import { bytesToBase64, base64ToBytes } from "../utils/conversion";
import {
  BINARY_EDITOR_STORE_NAME,
  BINARY_EDITOR_SNAPSHOTS_STORE,
  BINARY_EDITOR_AUTOSAVE_STORE,
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
} from "./keys";
import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
import { asyncLocalStorage } from "@/core/lib/storage/interfaces";
import { LocalStorageBinaryDocumentStorage } from "./localStorageBinaryDocumentStorage";
import {
  openSharedDatabase,
  closeSharedDatabase,
  clearStores,
  sharedDatabaseCorruption,
  resetSharedDatabase,
  type CorruptionState,
} from "@/core/lib/storage/database";

// =============================================================================
// Database Corruption State (uses shared manager)
// =============================================================================

/**
 * State tracking for database corruption detection
 * @deprecated Use sharedDatabaseCorruption from @/lib/storage/database instead
 */
export interface DatabaseCorruptionState {
  isCorrupted: boolean;
  errorMessage?: string;
}

/**
 * Get current database corruption state
 */
export function getDatabaseCorruptionState(): DatabaseCorruptionState {
  return sharedDatabaseCorruption.getState();
}

/**
 * Subscribe to database corruption events
 * @param listener - Callback when corruption is detected
 * @returns Unsubscribe function
 */
export function onDatabaseCorruption(listener: (state: CorruptionState) => void): () => void {
  return sharedDatabaseCorruption.subscribe(listener);
}

/**
 * Recover from a corrupted database and reload the page.
 *
 * Empties only the binary editor's stores; the database is shared with the
 * character editor, whose sets must survive. Deleting the whole database is
 * the last resort for a database too damaged to run a transaction on. A
 * blocked deletion rejects, so the recovery dialog can ask the user to close
 * other tabs and try again rather than reloading into the same state.
 *
 * @param reload Injected so tests can observe it; production reloads the page.
 */
export async function resetDatabase(reload: () => void = () => window.location.reload()): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    await clearStores([BINARY_EDITOR_STORE_NAME, BINARY_EDITOR_SNAPSHOTS_STORE, BINARY_EDITOR_AUTOSAVE_STORE]);
    sharedDatabaseCorruption.clear();
  } catch (error) {
    console.error(
      "Could not clear the binary editor's stores; deleting the shared database as a last resort:",
      error,
    );
    await resetSharedDatabase();
  }

  reload();
}

// =============================================================================
// Legacy Database Migration
// =============================================================================

const LEGACY_DB_NAME = "retrostack-binary-editor";

/**
 * Whether the legacy database exists, without creating it.
 *
 * indexedDB.open() with no version creates the database when it is absent,
 * which is what this probe used to do: every page load in a browser that never
 * had the legacy database created an empty one and left it behind. Browsers
 * without indexedDB.databases() (Firefox) skip the migration rather than risk
 * that; no deployed build ever wrote the legacy database, so nothing is lost.
 */
async function legacyDatabaseExists(): Promise<boolean> {
  if (typeof indexedDB === "undefined" || typeof indexedDB.databases !== "function") return false;

  try {
    const databases = await indexedDB.databases();
    return databases.some((entry) => entry.name === LEGACY_DB_NAME);
  } catch {
    return false;
  }
}

/**
 * Migrate data from legacy database to shared database
 */
async function migrateLegacyData(): Promise<void> {
  if (typeof indexedDB === "undefined") return;

  if (!(await legacyDatabaseExists())) return;

  try {
    // Open legacy database
    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(LEGACY_DB_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    // Get all documents from legacy database
    const legacyDocs = await new Promise<unknown[]>((resolve, reject) => {
      if (!legacyDb.objectStoreNames.contains("binary-editor-documents")) {
        resolve([]);
        return;
      }
      const transaction = legacyDb.transaction(["binary-editor-documents"], "readonly");
      const store = transaction.objectStore("binary-editor-documents");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    legacyDb.close();

    if (legacyDocs.length === 0) {
      // Delete empty legacy database
      await deleteLegacyDatabase();
      return;
    }

    // Open shared database and copy documents
    const { db: sharedDb } = await openSharedDatabase();
    if (!sharedDb) {
      console.error("Failed to open shared database for migration");
      return;
    }

    // Check if the store exists in the shared database
    if (!sharedDb.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
      console.warn("Binary editor store not found in shared database, skipping migration for now");
      // Don't delete legacy database - keep it for future migration attempts
      return;
    }

    // Copy documents to shared database
    await new Promise<void>((resolve, reject) => {
      const transaction = sharedDb.transaction([BINARY_EDITOR_STORE_NAME], "readwrite");
      const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);

      for (const doc of legacyDocs) {
        store.put(doc);
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });

    // Delete legacy database after successful migration
    await deleteLegacyDatabase();
  } catch (error) {
    console.error("Failed to migrate legacy data:", error);
  }
}

/**
 * Delete the legacy database
 */
async function deleteLegacyDatabase(): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(LEGACY_DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => {
      console.warn("Failed to delete legacy database");
      resolve();
    };
  });
}

// Run migration on module load (if in browser)
if (typeof window !== "undefined") {
  migrateLegacyData().catch(console.error);
}

// =============================================================================
// IndexedDB Access (uses shared database)
// =============================================================================

/**
 * Open the shared database for binary editor operations
 */
async function openDatabase(): Promise<IDBDatabase> {
  const { db, success, error } = await openSharedDatabase();
  if (!success || !db) {
    throw new Error(error || "Failed to open database");
  }

  // Verify the binary editor store exists
  if (!db.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
    const availableStores = Array.from(db.objectStoreNames);
    console.error(`Binary editor store "${BINARY_EDITOR_STORE_NAME}" not found in database.`);
    console.error(`Database version: ${db.version}, Available stores:`, availableStores);
    console.error(`Expected stores: ${BINARY_EDITOR_STORE_NAME}`);

    // Release the connection through its owner. Closing the handle directly
    // left the opener's cache holding a dead connection, so every later
    // transaction in either tool threw InvalidStateError.
    closeSharedDatabase();

    throw new Error(
      `Binary editor store not found (DB v${db.version}, stores: ${availableStores.join(", ")}). ` +
        "Please clear your browser's IndexedDB and refresh the page.",
    );
  }

  return db;
}

// =============================================================================
// localStorage Fallback
// =============================================================================

/**
 * localStorage-backed document storage, used only when IndexedDB is genuinely
 * absent - private browsing, or a restricted context.
 *
 * The character editor has had this since `CharacterStorage._initialize`
 * (`character-editor/lib/storage/storage.ts`) learned to set `db = null` on
 * `reason === "unavailable"`. The binary editor never did: every document
 * function called `openDatabase()`, which throws, so with no IndexedDB the tool
 * failed outright rather than degrading. A working fallback existed in
 * `createBinaryDocumentStorageWithFallback` but had no callers.
 *
 * Only `reason === "unavailable"` selects the fallback. A blocked upgrade or a
 * failed open must keep surfacing as an error - silently writing to localStorage
 * in those cases would leave the library looking empty while every save went
 * somewhere the next session never reads.
 */
let fallbackStorage: LocalStorageBinaryDocumentStorage | null = null;
let fallbackResolved = false;

async function getFallbackStorage(): Promise<LocalStorageBinaryDocumentStorage | null> {
  if (fallbackResolved) return fallbackStorage;

  const { success, reason } = await openSharedDatabase();
  if (!success && reason === "unavailable") {
    const storage = new LocalStorageBinaryDocumentStorage();
    await storage.initialize();
    fallbackStorage = storage;
    console.warn("IndexedDB is unavailable; binary documents are kept in localStorage for this session.");
  }

  fallbackResolved = true;
  return fallbackStorage;
}

// =============================================================================
// Document Storage Functions
// =============================================================================

export interface DocumentStorageResult {
  id: string;
  name: string;
  size: number;
  updatedAt: string;
}

/**
 * Save a document to IndexedDB
 */
export async function saveDocument(doc: BinaryDocument): Promise<void> {
  const fallback = await getFallbackStorage();
  if (fallback) {
    await fallback.save(doc);
    return;
  }

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);

    // Serialize document with Base64-encoded data
    const serialized = {
      ...doc,
      data: bytesToBase64(doc.data),
      metadata: {
        ...doc.metadata,
        updatedAt: new Date().toISOString(),
      },
    };

    const request = store.put(serialized);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
  });
}

/**
 * Load a document from IndexedDB
 */
export async function loadDocument(id: string): Promise<BinaryDocument | null> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getById(id);

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.get(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const result = request.result;
      if (!result) {
        resolve(null);
        return;
      }

      // Deserialize Base64 data back to Uint8Array
      const doc: BinaryDocument = {
        ...result,
        data: base64ToBytes(result.data) || new Uint8Array(0),
      };

      resolve(doc);
    };
  });
}

/**
 * Delete a document from IndexedDB
 */
export async function deleteDocument(id: string): Promise<void> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.delete(id);

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
  });
}

/**
 * List all documents in IndexedDB
 */
export async function listDocuments(): Promise<DocumentStorageResult[]> {
  const fallback = await getFallbackStorage();
  if (fallback) {
    const metadata = await fallback.getAllMetadata();
    return metadata
      .map((meta) => ({
        id: meta.id,
        name: meta.name,
        size: meta.fileSize,
        updatedAt: String(meta.updatedAt ?? meta.createdAt),
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      interface StoredDoc {
        id: string;
        name: string;
        metadata: {
          fileSize: number;
          updatedAt?: string;
          createdAt: string;
        };
      }

      const results: DocumentStorageResult[] = request.result.map((doc: StoredDoc) => ({
        id: doc.id,
        name: doc.name,
        size: doc.metadata.fileSize,
        updatedAt: doc.metadata.updatedAt || doc.metadata.createdAt,
      }));

      // Sort by updatedAt descending
      results.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      resolve(results);
    };
  });
}

/**
 * Get all serialized documents (for library display)
 * Note: This includes the binaryData as Base64 strings - use sparingly
 */
export async function getAllSerializedDocuments(): Promise<SerializedBinaryDocument[]> {
  const fallback = await getFallbackStorage();
  if (fallback) {
    const metadata = await fallback.getAllMetadata();
    const serialized = await Promise.all(metadata.map((meta) => fallback.getSerializedById(meta.id)));
    return serialized.filter((doc): doc is SerializedBinaryDocument => doc !== null);
  }

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      // Transform stored format to SerializedBinaryDocument
      interface StoredDoc {
        id: string;
        name: string;
        data: string; // Base64
        metadata: BinaryDocumentMetadata & { updatedAt?: string | number; createdAt?: string | number };
        regions?: unknown[];
        bookmarks?: unknown[];
      }

      const results: SerializedBinaryDocument[] = request.result.map((doc: StoredDoc) => {
        // Normalize timestamps - handle both ISO strings and numbers
        const updatedAt =
          typeof doc.metadata.updatedAt === "string"
            ? new Date(doc.metadata.updatedAt).getTime()
            : (doc.metadata.updatedAt ?? Date.now());
        const createdAt =
          typeof doc.metadata.createdAt === "string"
            ? new Date(doc.metadata.createdAt).getTime()
            : (doc.metadata.createdAt ?? Date.now());

        return {
          metadata: {
            ...doc.metadata,
            id: doc.id,
            name: doc.name,
            updatedAt,
            createdAt,
          },
          binaryData: doc.data,
          regions: (doc.regions ?? []) as SerializedBinaryDocument["regions"],
          bookmarks: (doc.bookmarks ?? []) as SerializedBinaryDocument["bookmarks"],
        };
      });

      resolve(results);
    };
  });
}

/**
 * Get all document metadata only (without binary data, for fast listing)
 */
export async function getAllDocumentMetadata(): Promise<BinaryDocumentMetadata[]> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getAllMetadata();

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      interface StoredDoc {
        id: string;
        name: string;
        metadata: BinaryDocumentMetadata & { updatedAt?: string | number; createdAt?: string | number };
      }

      const results: BinaryDocumentMetadata[] = request.result.map((doc: StoredDoc) => {
        // Normalize timestamps
        const updatedAt =
          typeof doc.metadata.updatedAt === "string"
            ? new Date(doc.metadata.updatedAt).getTime()
            : (doc.metadata.updatedAt ?? Date.now());
        const createdAt =
          typeof doc.metadata.createdAt === "string"
            ? new Date(doc.metadata.createdAt).getTime()
            : (doc.metadata.createdAt ?? Date.now());

        return {
          ...doc.metadata,
          id: doc.id,
          name: doc.name,
          updatedAt,
          createdAt,
        };
      });

      resolve(results);
    };
  });
}

/**
 * Toggle pinned status for a document
 */
export async function toggleDocumentPinned(id: string): Promise<void> {
  const doc = await loadDocument(id);
  if (!doc) throw new Error("Document not found");

  const isPinned = doc.metadata.isPinned ?? false;
  doc.metadata.isPinned = !isPinned;

  await saveDocument(doc);
}

/**
 * Update document metadata (without modifying binary data)
 */
export async function updateDocumentMetadata(id: string, updates: Partial<BinaryDocumentMetadata>): Promise<void> {
  const doc = await loadDocument(id);
  if (!doc) throw new Error("Document not found");

  doc.metadata = {
    ...doc.metadata,
    ...updates,
    id: doc.id, // Prevent ID change
    updatedAt: Date.now(),
  };
  doc.name = doc.metadata.name;

  await saveDocument(doc);
}

/**
 * Check if a document name exists (excluding a specific ID)
 */
export async function documentNameExists(name: string, excludeId?: string): Promise<boolean> {
  const allDocs = await getAllDocumentMetadata();
  return allDocs.some((doc) => doc.name.toLowerCase() === name.toLowerCase() && doc.id !== excludeId);
}

/**
 * Rename a document
 */
export async function renameDocument(id: string, newName: string): Promise<void> {
  await updateDocumentMetadata(id, { name: newName });
}

// =============================================================================
// Settings Storage Functions (Async)
// =============================================================================

/**
 * Recent file entry
 */
export interface RecentFile {
  id: string;
  name: string;
  openedAt: string;
}

/**
 * Creates an async settings storage adapter
 *
 * Uses IAsyncKeyValueStorage for all operations, making it easy to
 * replace localStorage with IndexedDB or remote storage in the future.
 *
 * @param storage - Async key-value storage (defaults to asyncLocalStorage)
 */
export function createSettingsStorage(storage: IAsyncKeyValueStorage = asyncLocalStorage) {
  return {
    /**
     * Get display settings
     */
    async getDisplaySettings(): Promise<DisplaySettings | null> {
      const stored = await storage.getItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY);
      if (!stored) return null;

      try {
        return JSON.parse(stored) as DisplaySettings;
      } catch {
        return null;
      }
    },

    /**
     * Save display settings
     */
    async setDisplaySettings(settings: DisplaySettings): Promise<void> {
      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY, JSON.stringify(settings));
    },

    /**
     * Get recent files
     */
    async getRecentFiles(): Promise<RecentFile[]> {
      const stored = await storage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
      if (!stored) return [];

      try {
        return JSON.parse(stored);
      } catch {
        return [];
      }
    },

    /**
     * Add a file to recent files
     */
    async addRecentFile(id: string, name: string): Promise<void> {
      const recent = await this.getRecentFiles();

      // Remove existing entry with same id
      const filtered = recent.filter((f) => f.id !== id);

      // Add to front
      filtered.unshift({ id, name, openedAt: new Date().toISOString() });

      // Keep only last 10
      const limited = filtered.slice(0, 10);

      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, JSON.stringify(limited));
    },

    /**
     * Clear recent files
     */
    async clearRecentFiles(): Promise<void> {
      await storage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
    },
  };
}

/** Default settings storage instance using async localStorage */
export const settingsStorage = createSettingsStorage();

// =============================================================================
// Legacy Sync Functions (deprecated - use settingsStorage instead)
// =============================================================================

/**
 * Get display settings from localStorage (sync, for backwards compatibility)
 * @deprecated Use settingsStorage.getDisplaySettings() instead
 */
export function getDisplaySettings(): DisplaySettings | null {
  if (typeof window === "undefined") return null;

  const stored = localStorage.getItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY);
  if (!stored) return null;

  try {
    return JSON.parse(stored) as DisplaySettings;
  } catch {
    return null;
  }
}

/**
 * Save display settings to localStorage (sync, for backwards compatibility)
 * @deprecated Use settingsStorage.setDisplaySettings() instead
 */
export function setDisplaySettings(settings: DisplaySettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY, JSON.stringify(settings));
}

/**
 * Get recent files from localStorage (sync, for backwards compatibility)
 * @deprecated Use settingsStorage.getRecentFiles() instead
 */
export function getRecentFiles(): RecentFile[] {
  if (typeof window === "undefined") return [];

  const stored = localStorage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
  if (!stored) return [];

  try {
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

/**
 * Add a file to recent files (sync, for backwards compatibility)
 * @deprecated Use settingsStorage.addRecentFile() instead
 */
export function addRecentFile(id: string, name: string): void {
  if (typeof window === "undefined") return;

  const recent = getRecentFiles();

  // Remove existing entry with same id
  const filtered = recent.filter((f) => f.id !== id);

  // Add to front
  filtered.unshift({ id, name, openedAt: new Date().toISOString() });

  // Keep only last 10
  const limited = filtered.slice(0, 10);

  localStorage.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, JSON.stringify(limited));
}

/**
 * Clear recent files (sync, for backwards compatibility)
 * @deprecated Use settingsStorage.clearRecentFiles() instead
 */
export function clearRecentFiles(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
}

// =============================================================================
// Storage Objects for Hook Compatibility
// =============================================================================

/**
 * IndexedDB-based document storage object
 */
export const indexedDBDocumentStorage = {
  saveDocument,
  loadDocument,
  deleteDocument,
  listDocuments,
  getAllSerializedDocuments,
  getAllDocumentMetadata,
  toggleDocumentPinned,
  updateDocumentMetadata,
  documentNameExists,
  renameDocument,
};

/**
 * LocalStorage-based settings storage object (sync, for backwards compatibility)
 * @deprecated Use settingsStorage instead for async operations
 */
export const localSettingsStorage = {
  getDisplaySettings,
  setDisplaySettings,
  getRecentFiles,
  addRecentFile,
  clearRecentFiles,
};

// =============================================================================
// Export Functions
// =============================================================================

/**
 * Export a document as a downloadable file
 */
export function exportDocument(doc: BinaryDocument): void {
  // Create a copy of the data to avoid SharedArrayBuffer issues
  const dataCopy = new Uint8Array(doc.data);
  const blob = new Blob([dataCopy.buffer as ArrayBuffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = doc.metadata.fileName || doc.name;
  link.click();

  URL.revokeObjectURL(url);
}

/**
 * Export selected bytes as a file
 */
export function exportBytes(bytes: Uint8Array, filename: string = "selection.bin"): void {
  // Create a copy of the data to avoid SharedArrayBuffer issues
  const dataCopy = new Uint8Array(bytes);
  const blob = new Blob([dataCopy.buffer as ArrayBuffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

// =============================================================================
// IBinaryDocumentStorage Implementation (IndexedDB)
// =============================================================================

import type { IBinaryDocumentStorage } from "./interfaces";

/**
 * IndexedDB-based binary document storage class
 *
 * Wraps the existing function-based storage to implement IBinaryDocumentStorage.
 */
class IndexedDBBinaryDocumentStorage implements IBinaryDocumentStorage {
  async initialize(): Promise<void> {
    // Initialize by opening the database
    await openDatabase();
  }

  async getById(id: string): Promise<BinaryDocument | null> {
    return loadDocument(id);
  }

  async save(doc: BinaryDocument): Promise<string> {
    await saveDocument(doc);
    return doc.id;
  }

  async delete(id: string): Promise<void> {
    return deleteDocument(id);
  }

  async clear(): Promise<void> {
    const docs = await this.getAllMetadata();
    for (const doc of docs) {
      await deleteDocument(doc.id);
    }
  }

  async getAllMetadata(): Promise<BinaryDocumentMetadata[]> {
    return getAllDocumentMetadata();
  }

  async getSerializedById(id: string): Promise<SerializedBinaryDocument | null> {
    const docs = await getAllSerializedDocuments();
    return docs.find((d) => d.metadata.id === id) || null;
  }

  async saveAs(doc: BinaryDocument, newName: string): Promise<string> {
    const newId = crypto.randomUUID();
    const now = Date.now();

    const newDoc: BinaryDocument = {
      ...doc,
      id: newId,
      name: newName,
      metadata: {
        ...doc.metadata,
        id: newId,
        name: newName,
        createdAt: now,
        updatedAt: now,
      },
    };

    await saveDocument(newDoc);
    return newId;
  }

  async exists(id: string): Promise<boolean> {
    const doc = await loadDocument(id);
    return doc !== null;
  }

  async getStorageSize(): Promise<number> {
    const docs = await getAllSerializedDocuments();
    let totalSize = 0;
    for (const doc of docs) {
      // Approximate size: metadata + binary data
      totalSize += doc.binaryData.length;
      totalSize += JSON.stringify(doc.metadata).length;
    }
    return totalSize;
  }

  /**
   * Get the storage backend type (for debugging)
   */
  getStorageType(): string {
    return "indexeddb";
  }
}

// =============================================================================
// Storage Factory with Automatic Fallback
// =============================================================================

import { isIndexedDBAvailable } from "@/core/lib/storage/database";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

/** Storage backend type */
export type StorageBackendType = "indexeddb" | "localstorage";

/** Result of storage creation */
export interface BinaryDocumentStorageResult {
  storage: IBinaryDocumentStorage;
  backend: StorageBackendType;
}

/**
 * Create binary document storage with automatic fallback
 *
 * Tries IndexedDB first, falls back to localStorage if unavailable.
 * The storage interface is the same regardless of backend.
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage with backend metadata
 *
 * @example
 * ```typescript
 * const { storage, backend } = await createBinaryDocumentStorageWithFallback();
 * console.log(`Using ${backend} storage`);
 * const metadata = await storage.getAllMetadata();
 * ```
 */
export async function createBinaryDocumentStorageWithFallback(
  kvStorage?: IKeyValueStorage,
): Promise<BinaryDocumentStorageResult> {
  // Try IndexedDB first if available
  if (isIndexedDBAvailable()) {
    try {
      const idbStorage = new IndexedDBBinaryDocumentStorage();
      await idbStorage.initialize();
      return { storage: idbStorage, backend: "indexeddb" };
    } catch (error) {
      console.warn("[Binary Editor] IndexedDB initialization failed:", error);
    }
  }

  // Fall back to localStorage
  const lsStorage = new LocalStorageBinaryDocumentStorage(kvStorage);
  await lsStorage.initialize();
  return { storage: lsStorage, backend: "localstorage" };
}

/**
 * Create binary document storage (simple version without metadata)
 *
 * @param kvStorage - Optional key-value storage for testing
 * @returns Promise resolving to storage instance
 */
export async function createBinaryDocumentStorage(kvStorage?: IKeyValueStorage): Promise<IBinaryDocumentStorage> {
  const result = await createBinaryDocumentStorageWithFallback(kvStorage);
  return result.storage;
}

// Export the localStorage storage class for direct use if needed
export { LocalStorageBinaryDocumentStorage } from "./localStorageBinaryDocumentStorage";
export { IndexedDBBinaryDocumentStorage };

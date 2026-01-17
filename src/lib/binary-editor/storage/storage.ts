/**
 * Binary Editor Storage Implementation
 *
 * Provides simple storage implementations for the binary editor.
 * Uses localStorage for settings and IndexedDB for documents.
 *
 * @module lib/binary-editor/storage/storage
 */

import type { BinaryDocument, DisplaySettings, SerializedBinaryDocument, BinaryDocumentMetadata } from "../types";
import { bytesToBase64, base64ToBytes } from "../utils/conversion";
import {
  BINARY_EDITOR_STORE_NAME,
  BINARY_EDITOR_AUTOSAVE_STORE,
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
} from "./keys";

// =============================================================================
// Database Corruption State
// =============================================================================

/**
 * State tracking for database corruption detection
 */
export interface DatabaseCorruptionState {
  isCorrupted: boolean;
  errorMessage?: string;
}

let corruptionState: DatabaseCorruptionState = {
  isCorrupted: false,
};

type CorruptionListener = (state: DatabaseCorruptionState) => void;
const corruptionListeners = new Set<CorruptionListener>();

/**
 * Notify all listeners of corruption state change
 */
function notifyCorruptionListeners(): void {
  corruptionListeners.forEach((listener) => listener({ ...corruptionState }));
}

/**
 * Mark the database as corrupted
 */
function setDatabaseCorrupted(errorMessage: string): void {
  corruptionState = {
    isCorrupted: true,
    errorMessage,
  };
  notifyCorruptionListeners();
}

/**
 * Get current database corruption state
 */
export function getDatabaseCorruptionState(): DatabaseCorruptionState {
  return { ...corruptionState };
}

/**
 * Subscribe to database corruption events
 * @param listener - Callback when corruption is detected
 * @returns Unsubscribe function
 */
export function onDatabaseCorruption(listener: CorruptionListener): () => void {
  corruptionListeners.add(listener);
  return () => corruptionListeners.delete(listener);
}

// =============================================================================
// IndexedDB Configuration
// =============================================================================

const IDB_DATABASE_NAME = "retrostack-binary-editor";
const IDB_VERSION = 1;

/**
 * Open IndexedDB database with corruption detection
 */
async function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_DATABASE_NAME, IDB_VERSION);

    request.onerror = () => {
      const error = request.error;
      // Detect known corruption error patterns
      const errorMessage = error?.message || String(error);
      if (
        errorMessage.includes("InvalidStateError") ||
        errorMessage.includes("corrupt") ||
        errorMessage.includes("Internal error opening backing store")
      ) {
        setDatabaseCorrupted(
          "The binary editor database appears to be corrupted. Your data may be unrecoverable."
        );
      }
      reject(error);
    };

    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Create documents store
      if (!db.objectStoreNames.contains(BINARY_EDITOR_STORE_NAME)) {
        const store = db.createObjectStore(BINARY_EDITOR_STORE_NAME, {
          keyPath: "id",
        });
        store.createIndex("name", "name", { unique: false });
        store.createIndex("updatedAt", "metadata.updatedAt", { unique: false });
      }

      // Create auto-save store
      if (!db.objectStoreNames.contains(BINARY_EDITOR_AUTOSAVE_STORE)) {
        db.createObjectStore(BINARY_EDITOR_AUTOSAVE_STORE, { keyPath: "id" });
      }
    };
  });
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
    request.onsuccess = () => resolve();

    transaction.oncomplete = () => db.close();
  });
}

/**
 * Load a document from IndexedDB
 */
export async function loadDocument(id: string): Promise<BinaryDocument | null> {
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

    transaction.oncomplete = () => db.close();
  });
}

/**
 * Delete a document from IndexedDB
 */
export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readwrite");
    const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();

    transaction.oncomplete = () => db.close();
  });
}

/**
 * List all documents in IndexedDB
 */
export async function listDocuments(): Promise<DocumentStorageResult[]> {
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
      results.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

      resolve(results);
    };

    transaction.oncomplete = () => db.close();
  });
}

/**
 * Get all serialized documents (for library display)
 * Note: This includes the binaryData as Base64 strings - use sparingly
 */
export async function getAllSerializedDocuments(): Promise<SerializedBinaryDocument[]> {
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
        const updatedAt = typeof doc.metadata.updatedAt === 'string'
          ? new Date(doc.metadata.updatedAt).getTime()
          : (doc.metadata.updatedAt ?? Date.now());
        const createdAt = typeof doc.metadata.createdAt === 'string'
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
          regions: (doc.regions ?? []) as SerializedBinaryDocument['regions'],
          bookmarks: (doc.bookmarks ?? []) as SerializedBinaryDocument['bookmarks'],
        };
      });

      resolve(results);
    };

    transaction.oncomplete = () => db.close();
  });
}

/**
 * Get all document metadata only (without binary data, for fast listing)
 */
export async function getAllDocumentMetadata(): Promise<BinaryDocumentMetadata[]> {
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
        const updatedAt = typeof doc.metadata.updatedAt === 'string'
          ? new Date(doc.metadata.updatedAt).getTime()
          : (doc.metadata.updatedAt ?? Date.now());
        const createdAt = typeof doc.metadata.createdAt === 'string'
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

    transaction.oncomplete = () => db.close();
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
  return allDocs.some(
    (doc) => doc.name.toLowerCase() === name.toLowerCase() && doc.id !== excludeId
  );
}

/**
 * Rename a document
 */
export async function renameDocument(id: string, newName: string): Promise<void> {
  await updateDocumentMetadata(id, { name: newName });
}

// =============================================================================
// Settings Storage Functions
// =============================================================================

/**
 * Get display settings from localStorage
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
 * Save display settings to localStorage
 */
export function setDisplaySettings(settings: DisplaySettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY, JSON.stringify(settings));
}

/**
 * Recent file entry
 */
export interface RecentFile {
  id: string;
  name: string;
  openedAt: string;
}

/**
 * Get recent files from localStorage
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
 * Add a file to recent files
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
 * Clear recent files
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
 * LocalStorage-based settings storage object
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
export function exportBytes(
  bytes: Uint8Array,
  filename: string = "selection.bin"
): void {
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

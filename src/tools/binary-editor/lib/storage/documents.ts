/**
 * Binary Editor - the document store
 *
 * Saving, reading, listing and renaming the library's documents in the shared
 * IndexedDB, or in localStorage where `database.ts` found no IndexedDB.
 *
 * @module tools/binary-editor/lib/storage/documents
 */

import type { BinaryDocument, SerializedBinaryDocument, BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";
import { bytesToBase64 } from "@/tools/binary-editor/lib/utils/conversion";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { toEpochMs } from "@/core/lib/storage/timestamps";
import { BINARY_EDITOR_STORE_NAME } from "./keys";
import { decodeStoredBytes } from "./storedBytes";
import { documentStorageBackend, getFallbackStorage, openDatabase } from "@/tools/binary-editor/lib/storage/database";

// =============================================================================
// Document Storage Functions
// =============================================================================

export interface DocumentStorageResult {
  id: string;
  name: string;
  size: number;
  /** Epoch milliseconds */
  updatedAt: number;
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
  const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readwrite");
  const store = transaction.objectStore(BINARY_EDITOR_STORE_NAME);

  // Serialize document with Base64-encoded data
  const serialized = {
    ...doc,
    data: bytesToBase64(doc.data),
    metadata: {
      ...doc.metadata,
      updatedAt: Date.now(),
    },
  };

  store.put(serialized);
  await promisifyTransaction(transaction, "Document save");
}

/**
 * Load a document from IndexedDB
 */
export async function loadDocument(id: string): Promise<BinaryDocument | null> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getById(id);

  const db = await openDatabase();
  const store = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly").objectStore(BINARY_EDITOR_STORE_NAME);
  const result = await promisifyRequest(store.get(id));
  if (!result) return null;

  // Deserialize Base64 data back to Uint8Array; older records carry ISO-string timestamps
  const doc: BinaryDocument = {
    ...result,
    data: decodeStoredBytes(id, result.data),
    metadata: {
      ...result.metadata,
      updatedAt: toEpochMs(result.metadata.updatedAt),
      createdAt: toEpochMs(result.metadata.createdAt),
    },
  };
  return doc;
}

/**
 * Delete a document from IndexedDB
 */
export async function deleteDocument(id: string): Promise<void> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.delete(id);

  const db = await openDatabase();
  const transaction = db.transaction(BINARY_EDITOR_STORE_NAME, "readwrite");
  transaction.objectStore(BINARY_EDITOR_STORE_NAME).delete(id);
  await promisifyTransaction(transaction, "Document delete");
}

/** A document as the store holds it. Older records carry ISO-string timestamps. */
interface StoredDocument {
  id: string;
  name: string;
  /** Base64 */
  data: string;
  metadata: Omit<BinaryDocumentMetadata, "updatedAt" | "createdAt"> & { updatedAt?: string | number; createdAt?: string | number };
  regions?: unknown[];
  bookmarks?: unknown[];
}

/**
 * Every record in the store, each with its details as the tool reads them:
 * the record's own id and name, and its timestamps as numbers.
 */
async function readAllStored(): Promise<Array<{ stored: StoredDocument; metadata: BinaryDocumentMetadata }>> {
  const db = await openDatabase();
  const store = db.transaction(BINARY_EDITOR_STORE_NAME, "readonly").objectStore(BINARY_EDITOR_STORE_NAME);
  const records: StoredDocument[] = await promisifyRequest(store.getAll());
  return records.map((stored) => ({
    stored,
    metadata: {
      ...stored.metadata,
      id: stored.id,
      name: stored.name,
      updatedAt: toEpochMs(stored.metadata.updatedAt),
      createdAt: toEpochMs(stored.metadata.createdAt),
    },
  }));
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
        updatedAt: meta.updatedAt ?? meta.createdAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  const results: DocumentStorageResult[] = (await readAllStored()).map(({ stored }) => ({
    id: stored.id,
    name: stored.name,
    size: stored.metadata.fileSize,
    // A record that was never updated is dated by when it was made
    updatedAt: toEpochMs(stored.metadata.updatedAt ?? stored.metadata.createdAt),
  }));

  // Sort by updatedAt descending
  results.sort((a, b) => b.updatedAt - a.updatedAt);

  return results;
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

  return (await readAllStored()).map(({ stored, metadata }) => ({
    metadata,
    binaryData: stored.data,
    regions: (stored.regions ?? []) as SerializedBinaryDocument["regions"],
    bookmarks: (stored.bookmarks ?? []) as SerializedBinaryDocument["bookmarks"],
  }));
}

/**
 * Get all document metadata only (without binary data, for fast listing)
 */
export async function getAllDocumentMetadata(): Promise<BinaryDocumentMetadata[]> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getAllMetadata();

  return (await readAllStored()).map(({ metadata }) => metadata);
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
  backend: documentStorageBackend,
};

/**
 * Binary Editor - the document store
 *
 * Saving, reading, listing and renaming the library's documents. A document
 * is a file in the file store (`vfsDocuments.ts`), where Files shows it and
 * any tool can open it. In a browser with no IndexedDB the file store lasts
 * only the visit, so there the documents stay in localStorage, as they were
 * before they were files.
 *
 * The first use brings across what an earlier release saved in the shared
 * database's own store (`legacyAdoption.ts`).
 *
 * @module tools/binary-editor/lib/storage/documents
 */

import type { BinaryDocument, SerializedBinaryDocument, BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { documentStorageBackend, getFallbackStorage, legacyMigration } from "@/tools/binary-editor/lib/storage/database";
import { adoptLegacyBinaryDocuments, browserLegacySource, isDamagedLegacyDocument } from "@/tools/binary-editor/lib/storage/legacyAdoption";
import { DAMAGED_DOCUMENT } from "@/tools/binary-editor/lib/storage/storedBytes";
import { createVfsDocumentStore, type DocumentStorageResult, type VfsDocumentStore } from "@/tools/binary-editor/lib/storage/vfsDocuments";

export type { DocumentStorageResult };

// =============================================================================
// The file store
// =============================================================================

let opening: Promise<VfsDocumentStore> | null = null;

/**
 * The documents in the file store, opened once. What an earlier release saved
 * is adopted before the first read, so a returning user's library is whole the
 * first time it is listed. The adoption reports its own failures and is tried
 * again on the next visit; it never keeps the library from opening.
 */
function fileStore(): Promise<VfsDocumentStore> {
  opening ??= (async () => {
    const fs = await getFileSystem();
    // The move out of the editor's first database of its own, which fills the store the adoption reads.
    await legacyMigration;
    await adoptLegacyBinaryDocuments({ fs, source: browserLegacySource() });
    return createVfsDocumentStore(fs);
  })().catch((error: unknown) => {
    // A failed open is not kept: a blocked upgrade is over once the other tab closes.
    opening = null;
    throw error;
  });
  return opening;
}

// =============================================================================
// Document Storage Functions
// =============================================================================

/**
 * Save a document: write its file, or its localStorage copy where there is no IndexedDB
 */
export async function saveDocument(doc: BinaryDocument): Promise<void> {
  const fallback = await getFallbackStorage();
  if (fallback) {
    await fallback.save(doc);
    return;
  }
  await (await fileStore()).save(doc);
}

/**
 * Load a document by its id, which is its file's id
 */
export async function loadDocument(id: string): Promise<BinaryDocument | null> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getById(id);
  const document = await (await fileStore()).load(id);
  if (!document && isDamagedLegacyDocument(id)) throw new Error(DAMAGED_DOCUMENT);
  return document;
}

/**
 * Delete a document
 */
export async function deleteDocument(id: string): Promise<void> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.delete(id);
  await (await fileStore()).remove(id);
}

/**
 * List all documents, the latest change first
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
  return (await fileStore()).list();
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
  return (await fileStore()).allSerialized();
}

/**
 * Get all document metadata only (without binary data, for fast listing)
 */
export async function getAllDocumentMetadata(): Promise<BinaryDocumentMetadata[]> {
  const fallback = await getFallbackStorage();
  if (fallback) return fallback.getAllMetadata();
  return (await fileStore()).allMetadata();
}

/**
 * Toggle pinned status for a document
 */
export async function toggleDocumentPinned(id: string): Promise<void> {
  // A pin is the file's own: set there, the bytes are not written again, and a locked file can be pinned.
  if (!(await getFallbackStorage())) {
    if (!(await (await fileStore()).togglePinned(id))) throw new Error("Document not found");
    return;
  }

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
 * The document store as the hooks take it. Named for where the documents were
 * kept before they were files.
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

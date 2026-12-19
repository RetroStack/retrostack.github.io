/**
 * localStorage-backed Binary Document Storage
 *
 * Implements IBinaryDocumentStorage using localStorage as a fallback
 * when IndexedDB is unavailable. Uses per-entity keys for efficiency.
 *
 * @module lib/binary-editor/storage/localStorageBinaryDocumentStorage
 */

import { toEpochMs } from "@/core/lib/storage/timestamps";
import type { BinaryDocument, BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { bytesToBase64 } from "@/tools/binary-editor/lib/utils/conversion";
import { decodeStoredBytes } from "./storedBytes";
import type { IBinaryDocumentStorage } from "./interfaces";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { readStoredJson } from "@/core/lib/storage/storedJson";

// =============================================================================
// localStorage Key Prefix
// =============================================================================

const TOOL_NAME = "binary-editor";

// =============================================================================
// Index Entry Type
// =============================================================================

interface BinaryDocumentIndexEntry {
  id: string;
  name: string;
  updatedAt: number;
  createdAt: number;
  isPinned: boolean;
  fileSize: number;
  fileName: string;
  origin: "uploaded" | "created" | "character-editor" | "shared";
}

// =============================================================================
// LocalStorageBinaryDocumentStorage Class
// =============================================================================

/**
 * localStorage-backed binary document storage
 */
export class LocalStorageBinaryDocumentStorage implements IBinaryDocumentStorage {
  private kvStorage: IKeyValueStorage;

  constructor(kvStorage?: IKeyValueStorage) {
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
  }

  // ===========================================================================
  // Key Generation
  // ===========================================================================

  private getIndexKey(): string {
    return `retrostack-${TOOL_NAME}-ls-index`;
  }

  private getEntityKey(id: string): string {
    return `retrostack-${TOOL_NAME}-ls-entity-${id}`;
  }

  // ===========================================================================
  // Index Management
  // ===========================================================================

  private loadIndex(): BinaryDocumentIndexEntry[] {
    // An unreadable index is kept aside by the read: the next save writes a
    // new one over it, and everything it listed can no longer be found.
    const isIndex = (value: unknown): value is BinaryDocumentIndexEntry[] => Array.isArray(value);
    return readStoredJson(this.kvStorage, this.getIndexKey(), isIndex) ?? [];
  }

  private saveIndex(index: BinaryDocumentIndexEntry[]): void {
    this.kvStorage.setItem(this.getIndexKey(), JSON.stringify(index));
  }

  private updateIndex(doc: BinaryDocument): void {
    const index = this.loadIndex();
    const existingIdx = index.findIndex((e) => e.id === doc.id);

    const entry: BinaryDocumentIndexEntry = {
      id: doc.id,
      name: doc.name,
      updatedAt: toEpochMs(doc.metadata.updatedAt),
      createdAt: toEpochMs(doc.metadata.createdAt),
      isPinned: doc.metadata.isPinned ?? false,
      fileSize: doc.metadata.fileSize,
      fileName: doc.metadata.fileName,
      origin: doc.metadata.origin,
    };

    if (existingIdx >= 0) {
      index[existingIdx] = entry;
    } else {
      index.push(entry);
    }

    this.saveIndex(index);
  }

  private removeFromIndex(id: string): void {
    const index = this.loadIndex();
    const filtered = index.filter((e) => e.id !== id);
    this.saveIndex(filtered);
  }

  // ===========================================================================
  // Entity Storage
  // ===========================================================================

  private loadSerializedDocument(id: string): SerializedBinaryDocument | null {
    const data = this.kvStorage.getItem(this.getEntityKey(id));
    if (!data) return null;
    try {
      return JSON.parse(data) as SerializedBinaryDocument;
    } catch {
      console.warn(`Failed to deserialize document ${id}`);
      return null;
    }
  }

  private saveSerializedDocument(doc: SerializedBinaryDocument): void {
    this.kvStorage.setItem(this.getEntityKey(doc.metadata.id), JSON.stringify(doc));
  }

  private deleteSerializedDocument(id: string): void {
    this.kvStorage.removeItem(this.getEntityKey(id));
  }

  // ===========================================================================
  // IEntityStorageBase Implementation
  // ===========================================================================

  async initialize(): Promise<void> {
    // No initialization needed for localStorage
  }

  async getById(id: string): Promise<BinaryDocument | null> {
    const serialized = this.loadSerializedDocument(id);
    if (!serialized) return null;

    // Deserialize Base64 data back to Uint8Array
    return {
      id: serialized.metadata.id,
      name: serialized.metadata.name,
      data: decodeStoredBytes(id, serialized.binaryData),
      metadata: serialized.metadata,
      regions: serialized.regions,
      bookmarks: serialized.bookmarks,
    };
  }

  async save(doc: BinaryDocument): Promise<string> {
    const now = Date.now();

    // Serialize document with Base64-encoded data
    const serialized: SerializedBinaryDocument = {
      metadata: {
        ...doc.metadata,
        id: doc.id,
        name: doc.name,
        updatedAt: now,
        createdAt: doc.metadata.createdAt ?? now,
      },
      binaryData: bytesToBase64(doc.data),
      regions: doc.regions ?? [],
      bookmarks: doc.bookmarks ?? [],
    };

    this.saveSerializedDocument(serialized);
    this.updateIndex({
      ...doc,
      metadata: { ...doc.metadata, updatedAt: now },
    });

    return doc.id;
  }

  async delete(id: string): Promise<void> {
    this.deleteSerializedDocument(id);
    this.removeFromIndex(id);
  }

  async clear(): Promise<void> {
    const index = this.loadIndex();
    for (const entry of index) {
      this.deleteSerializedDocument(entry.id);
    }
    this.saveIndex([]);
  }

  // ===========================================================================
  // IBinaryDocumentStorage Implementation
  // ===========================================================================

  async getAllMetadata(): Promise<BinaryDocumentMetadata[]> {
    const index = this.loadIndex();

    // Convert index entries to metadata
    return index.map((entry) => ({
      id: entry.id,
      name: entry.name,
      updatedAt: entry.updatedAt,
      createdAt: entry.createdAt,
      isPinned: entry.isPinned,
      fileSize: entry.fileSize,
      fileName: entry.fileName,
      origin: entry.origin,
    }));
  }

  async getSerializedById(id: string): Promise<SerializedBinaryDocument | null> {
    return this.loadSerializedDocument(id);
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

    await this.save(newDoc);
    return newId;
  }

  async exists(id: string): Promise<boolean> {
    const index = this.loadIndex();
    return index.some((e) => e.id === id);
  }

  async getStorageSize(): Promise<number> {
    const index = this.loadIndex();
    let totalSize = 0;

    for (const entry of index) {
      const key = this.getEntityKey(entry.id);
      const data = this.kvStorage.getItem(key);
      if (data) {
        totalSize += data.length * 2; // UTF-16 characters are 2 bytes
      }
    }

    // Add index size
    const indexData = this.kvStorage.getItem(this.getIndexKey());
    if (indexData) {
      totalSize += indexData.length * 2;
    }

    return totalSize;
  }

  // ===========================================================================
  // Utility Methods
  // ===========================================================================

  /** Every key this fallback has written: what a reset has to remove. */
  storageKeys(): string[] {
    return [this.getIndexKey(), ...this.loadIndex().map((entry) => this.getEntityKey(entry.id))];
  }

  /**
   * Get the storage backend type (for debugging)
   */
  getStorageType(): string {
    return "localStorage";
  }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a localStorage-backed binary document storage
 *
 * @param kvStorage - Optional key-value storage (for testing)
 * @returns LocalStorageBinaryDocumentStorage instance
 */
export function createLocalStorageBinaryDocumentStorage(
  kvStorage?: IKeyValueStorage,
): LocalStorageBinaryDocumentStorage {
  return new LocalStorageBinaryDocumentStorage(kvStorage);
}

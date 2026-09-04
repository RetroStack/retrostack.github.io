/**
 * Binary Editor - Test Utilities
 *
 * In-memory storage doubles for hook and component tests. They live under
 * __tests__ so the production bundle never carries them.
 */

import type { BinarySnapshot, IBinarySnapshotStorage } from "@/tools/binary-editor/lib/storage/snapshots";
import { MAX_SNAPSHOTS_PER_DOCUMENT } from "@/tools/binary-editor/lib/storage/keys";
import type { BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

/**
 * Create an in-memory snapshot storage that enforces the per-document limit
 */
export function createMockSnapshotStorage(): IBinarySnapshotStorage {
  const snapshots = new Map<string, BinarySnapshot>();

  const forDocument = (docId: string) => Array.from(snapshots.values()).filter((s) => s.documentId === docId);

  const getSnapshotsForDocument = async (docId: string) => forDocument(docId).sort((a, b) => b.createdAt - a.createdAt);

  const getSnapshotById = async (id: string) => snapshots.get(id) ?? null;

  const saveSnapshot = async (snapshot: BinarySnapshot) => {
    if (forDocument(snapshot.documentId).length >= MAX_SNAPSHOTS_PER_DOCUMENT) {
      throw new Error(`Maximum of ${MAX_SNAPSHOTS_PER_DOCUMENT} snapshots per document`);
    }
    snapshots.set(snapshot.id, snapshot);
  };

  const deleteSnapshot = async (id: string) => {
    snapshots.delete(id);
  };

  const deleteAllSnapshotsForDocument = async (docId: string) => {
    for (const [id, snapshot] of snapshots.entries()) {
      if (snapshot.documentId === docId) {
        snapshots.delete(id);
      }
    }
  };

  const renameSnapshot = async (id: string, newName: string) => {
    const snapshot = snapshots.get(id);
    if (!snapshot) throw new Error("Snapshot not found");
    snapshots.set(id, { ...snapshot, name: newName });
  };

  const getSnapshotCount = async (docId: string) => forDocument(docId).length;

  const isAtSnapshotCapacity = async (docId: string) => forDocument(docId).length >= MAX_SNAPSHOTS_PER_DOCUMENT;

  return {
    // Base interface methods (ISnapshotStorageBase)
    save: saveSnapshot,
    getForEntity: getSnapshotsForDocument,
    getById: getSnapshotById,
    delete: deleteSnapshot,
    deleteAllForEntity: deleteAllSnapshotsForDocument,
    rename: renameSnapshot,
    getCount: getSnapshotCount,
    isAtCapacity: isAtSnapshotCapacity,
    getMaxSnapshots: () => MAX_SNAPSHOTS_PER_DOCUMENT,

    // IBinarySnapshotStorage legacy method aliases (required for interface compatibility)
    getSnapshotsForDocument,
    getSnapshotById,
    saveSnapshot,
    deleteSnapshot,
    deleteAllSnapshotsForDocument,
    renameSnapshot,
    getSnapshotCount,
    isAtSnapshotCapacity,
  };
}

/**
 * A ramp of `length` bytes, starting at `start` and wrapping at 256.
 *
 * Every byte differs from its neighbours, so an off-by-one in an offset, a
 * stride or an endianness shows up as a wrong value rather than as a
 * coincidentally-equal one.
 */
export function ramp(length: number, start = 0): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) bytes[i] = (start + i) % 256;
  return bytes;
}

/**
 * A serialized document as the storage layer hands one back.
 *
 * The library lists *serialized* documents and each card decodes `binaryData`
 * to draw its hex preview, so a document built with raw bytes makes the card
 * throw on render.
 */
export function createSerializedDocument(
  name: string,
  overrides: Partial<BinaryDocumentMetadata> = {},
  bytes: Uint8Array = ramp(64),
): SerializedBinaryDocument {
  return {
    metadata: {
      id: overrides.id ?? name.toLowerCase().replace(/\s+/g, "-"),
      name,
      fileName: `${name}.bin`,
      fileSize: bytes.length,
      origin: "uploaded",
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      ...overrides,
    },
    binaryData: Buffer.from(bytes).toString("base64"),
    regions: [],
    bookmarks: [],
  };
}

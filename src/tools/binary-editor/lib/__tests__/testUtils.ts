/**
 * Binary Editor - Test Utilities
 *
 * In-memory storage doubles for hook and component tests. They live under
 * __tests__ so the production bundle never carries them.
 */

import type { BinarySnapshot, IBinarySnapshotStorage } from "@/tools/binary-editor/lib/storage/snapshots";
import type { ICharacterStorageAdapter } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { MAX_SNAPSHOTS_PER_DOCUMENT } from "@/tools/binary-editor/lib/storage/keys";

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
 * Create an in-memory character storage adapter for useCharacterRomSync
 */
export function createMockCharacterStorage(
  initialSets: Array<{
    id: string;
    name: string;
    binaryData: string;
    config: {
      width: number;
      height: number;
      bitDirection: "msb" | "lsb";
      padding: "left" | "right";
      byteOrder?: "big" | "little";
    };
  }> = [],
): ICharacterStorageAdapter {
  type SerializedCharacterSet = Awaited<ReturnType<ICharacterStorageAdapter["getAll"]>>[number];

  const sets = new Map<string, SerializedCharacterSet>(
    initialSets.map((set) => [
      set.id,
      {
        metadata: {
          id: set.id,
          name: set.name,
          description: "",
          source: "test",
          createdAt: Date.now(),
          updatedAt: Date.now(),
          isBuiltIn: false,
          manufacturer: "",
          system: "",
          chip: "",
          locale: "",
          isPinned: false,
          notes: [],
          origin: "created" as const,
        },
        config: {
          ...set.config,
          byteOrder: set.config.byteOrder ?? "big",
        },
        binaryData: set.binaryData,
      },
    ]),
  );

  return {
    getAll: async () => Array.from(sets.values()),
    getById: async (id) => sets.get(id) ?? null,
    save: async (set) => {
      sets.set(set.metadata.id, set);
      return set.metadata.id;
    },
  };
}

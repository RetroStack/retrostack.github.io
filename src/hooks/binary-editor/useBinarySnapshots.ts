/**
 * Binary Editor - Snapshots Management Hook
 *
 * Manages named snapshots of binary documents. Handles:
 * - Creating snapshots from current data
 * - Listing snapshots for a document
 * - Restoring data from snapshots
 * - Deleting and renaming snapshots
 *
 * Supports dependency injection for testing via storage parameter.
 *
 * @module hooks/binary-editor/useBinarySnapshots
 */
"use client";

import { useCallback, useMemo } from "react";
import {
  type BinarySnapshot,
  type IBinarySnapshotStorage,
  indexedDBSnapshotStorage,
  createBinarySnapshot,
  restoreBinarySnapshot,
} from "@/lib/binary-editor/storage/snapshots";
import { useSnapshotsBase } from "@/hooks/useSnapshotsBase";

/**
 * Options for useBinarySnapshots hook
 */
export interface UseBinarySnapshotsOptions {
  /**
   * Storage implementation to use.
   * Defaults to the real IndexedDB storage.
   * Pass a mock implementation for testing.
   */
  storage?: IBinarySnapshotStorage;
}

/**
 * Result of the useBinarySnapshots hook
 */
export interface UseBinarySnapshotsResult {
  /** Snapshots for the current document */
  snapshots: BinarySnapshot[];
  /** Loading state */
  loading: boolean;
  /** Error state */
  error: string | null;
  /** Number of snapshots */
  count: number;
  /** Maximum snapshots allowed */
  maxSnapshots: number;
  /** Whether at capacity */
  isAtCapacity: boolean;
  /** Refresh the snapshots list */
  refresh: () => Promise<void>;
  /**
   * Create a new snapshot
   * @param name - Name for the snapshot
   * @param data - Binary data to snapshot
   * @param description - Optional description
   */
  createSnapshot: (name: string, data: Uint8Array, description?: string) => Promise<void>;
  /**
   * Restore data from a snapshot
   * @param snapshotId - ID of the snapshot to restore
   * @returns The restored binary data
   */
  restoreSnapshot: (snapshotId: string) => Promise<Uint8Array>;
  /**
   * Delete a snapshot
   * @param snapshotId - ID of the snapshot to delete
   */
  deleteSnapshot: (snapshotId: string) => Promise<void>;
  /**
   * Delete all snapshots for this document
   */
  deleteAllSnapshots: () => Promise<void>;
  /**
   * Rename a snapshot
   * @param snapshotId - ID of the snapshot
   * @param newName - New name
   */
  renameSnapshot: (snapshotId: string, newName: string) => Promise<void>;
}

/**
 * Hook for managing binary document snapshots
 *
 * This is a thin wrapper around useSnapshotsBase that provides
 * binary-editor-specific API for saving and restoring snapshots.
 *
 * @param documentId - ID of the document to manage snapshots for
 * @param options - Optional configuration including storage dependency injection
 */
export function useBinarySnapshots(
  documentId: string | null,
  options?: UseBinarySnapshotsOptions
): UseBinarySnapshotsResult {
  // Use injected storage or default
  const storage = useMemo(
    () => options?.storage ?? indexedDBSnapshotStorage,
    [options?.storage]
  );

  // Use the base hook for common snapshot logic
  const base = useSnapshotsBase<BinarySnapshot, Uint8Array>({
    entityId: documentId,
    enabled: true,
    storage,
  });

  // Wrap createSnapshot to provide binary-editor-specific API
  const createSnapshotHandler = useCallback(
    async (name: string, data: Uint8Array, description?: string): Promise<void> => {
      if (!documentId) {
        throw new Error("No document ID");
      }

      const success = await base.saveNewSnapshot(name, () =>
        createBinarySnapshot(documentId, name, data, description)
      );

      if (!success) {
        throw new Error(base.error || "Failed to create snapshot");
      }
    },
    [documentId, base]
  );

  // Wrap restoreSnapshot to provide binary-editor-specific API
  const restoreSnapshotHandler = useCallback(
    async (snapshotId: string): Promise<Uint8Array> => {
      const result = await base.restore(snapshotId, restoreBinarySnapshot);
      if (!result) {
        throw new Error(base.error || "Failed to restore snapshot");
      }
      return result;
    },
    [base]
  );

  // Wrap deleteSnapshot to throw on error (matching original API)
  const deleteSnapshotHandler = useCallback(
    async (snapshotId: string): Promise<void> => {
      const success = await base.remove(snapshotId);
      if (!success) {
        throw new Error(base.error || "Failed to delete snapshot");
      }
    },
    [base]
  );

  // Wrap deleteAllSnapshots to throw on error (matching original API)
  const deleteAllSnapshotsHandler = useCallback(async (): Promise<void> => {
    const success = await base.removeAll();
    if (!success) {
      throw new Error(base.error || "Failed to delete all snapshots");
    }
  }, [base]);

  // Wrap renameSnapshot to throw on error (matching original API)
  const renameSnapshotHandler = useCallback(
    async (snapshotId: string, newName: string): Promise<void> => {
      const success = await base.rename(snapshotId, newName);
      if (!success) {
        throw new Error(base.error || "Failed to rename snapshot");
      }
    },
    [base]
  );

  return {
    snapshots: base.snapshots,
    loading: base.loading,
    error: base.error,
    count: base.count,
    maxSnapshots: base.maxSnapshots,
    isAtCapacity: base.isAtCapacity,
    refresh: base.refresh,
    createSnapshot: createSnapshotHandler,
    restoreSnapshot: restoreSnapshotHandler,
    deleteSnapshot: deleteSnapshotHandler,
    deleteAllSnapshots: deleteAllSnapshotsHandler,
    renameSnapshot: renameSnapshotHandler,
  };
}

/**
 * Create a mock storage for testing
 */
export function createMockSnapshotStorage(): IBinarySnapshotStorage {
  const snapshots = new Map<string, BinarySnapshot>();

  const getSnapshotsForDocument = async (docId: string) => {
    return Array.from(snapshots.values())
      .filter((s) => s.documentId === docId)
      .sort((a, b) => b.createdAt - a.createdAt);
  };

  const getSnapshotById = async (id: string) => snapshots.get(id) ?? null;

  const saveSnapshot = async (snapshot: BinarySnapshot) => {
    const docSnapshots = Array.from(snapshots.values()).filter(
      (s) => s.documentId === snapshot.documentId
    );
    if (docSnapshots.length >= 10) {
      throw new Error("Maximum of 10 snapshots per document");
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

  const getSnapshotCount = async (docId: string) => {
    return Array.from(snapshots.values()).filter((s) => s.documentId === docId).length;
  };

  const isAtSnapshotCapacity = async (docId: string) => {
    const count = Array.from(snapshots.values()).filter(
      (s) => s.documentId === docId
    ).length;
    return count >= 10;
  };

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
    getMaxSnapshots: () => 10,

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

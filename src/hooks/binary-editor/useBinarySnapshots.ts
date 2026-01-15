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

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  type BinarySnapshot,
  type IBinarySnapshotStorage,
  indexedDBSnapshotStorage,
  createBinarySnapshot,
  restoreBinarySnapshot,
  getMaxSnapshots,
} from "@/lib/binary-editor/storage/snapshots";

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
  atCapacity: boolean;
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

  // State
  const [snapshots, setSnapshots] = useState<BinarySnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Computed values
  const count = snapshots.length;
  const maxSnapshots = getMaxSnapshots();
  const atCapacity = count >= maxSnapshots;

  // Load snapshots
  const loadSnapshots = useCallback(async () => {
    if (!documentId) {
      setSnapshots([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const snaps = await storage.getSnapshotsForDocument(documentId);
      setSnapshots(snaps);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load snapshots");
    } finally {
      setLoading(false);
    }
  }, [documentId, storage]);

  // Initial load
  useEffect(() => {
    loadSnapshots();
  }, [loadSnapshots]);

  // Refresh
  const refresh = useCallback(async () => {
    await loadSnapshots();
  }, [loadSnapshots]);

  // Create snapshot
  const createSnapshotHandler = useCallback(
    async (name: string, data: Uint8Array, description?: string): Promise<void> => {
      if (!documentId) {
        throw new Error("No document ID");
      }

      try {
        const snapshot = createBinarySnapshot(documentId, name, data, description);
        await storage.saveSnapshot(snapshot);
        await refresh();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to create snapshot";
        setError(message);
        throw new Error(message);
      }
    },
    [documentId, storage, refresh]
  );

  // Restore snapshot
  const restoreSnapshotHandler = useCallback(
    async (snapshotId: string): Promise<Uint8Array> => {
      try {
        const snapshot = await storage.getSnapshotById(snapshotId);
        if (!snapshot) {
          throw new Error("Snapshot not found");
        }

        return restoreBinarySnapshot(snapshot);
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to restore snapshot";
        setError(message);
        throw new Error(message);
      }
    },
    [storage]
  );

  // Delete snapshot
  const deleteSnapshotHandler = useCallback(
    async (snapshotId: string): Promise<void> => {
      try {
        await storage.deleteSnapshot(snapshotId);
        await refresh();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to delete snapshot";
        setError(message);
        throw new Error(message);
      }
    },
    [storage, refresh]
  );

  // Delete all snapshots
  const deleteAllSnapshotsHandler = useCallback(async (): Promise<void> => {
    if (!documentId) return;

    try {
      await storage.deleteAllSnapshotsForDocument(documentId);
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to delete all snapshots";
      setError(message);
      throw new Error(message);
    }
  }, [documentId, storage, refresh]);

  // Rename snapshot
  const renameSnapshotHandler = useCallback(
    async (snapshotId: string, newName: string): Promise<void> => {
      try {
        await storage.renameSnapshot(snapshotId, newName);
        await refresh();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to rename snapshot";
        setError(message);
        throw new Error(message);
      }
    },
    [storage, refresh]
  );

  return {
    snapshots,
    loading,
    error,
    count,
    maxSnapshots,
    atCapacity,
    refresh,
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

  return {
    getSnapshotsForDocument: async (documentId: string) => {
      return Array.from(snapshots.values())
        .filter((s) => s.documentId === documentId)
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    getSnapshotById: async (id: string) => snapshots.get(id) ?? null,
    saveSnapshot: async (snapshot: BinarySnapshot) => {
      const docSnapshots = Array.from(snapshots.values()).filter(
        (s) => s.documentId === snapshot.documentId
      );
      if (docSnapshots.length >= 10) {
        throw new Error("Maximum of 10 snapshots per document");
      }
      snapshots.set(snapshot.id, snapshot);
    },
    deleteSnapshot: async (id: string) => {
      snapshots.delete(id);
    },
    deleteAllSnapshotsForDocument: async (documentId: string) => {
      for (const [id, snapshot] of snapshots.entries()) {
        if (snapshot.documentId === documentId) {
          snapshots.delete(id);
        }
      }
    },
    renameSnapshot: async (id: string, newName: string) => {
      const snapshot = snapshots.get(id);
      if (!snapshot) throw new Error("Snapshot not found");
      snapshots.set(id, { ...snapshot, name: newName });
    },
    getSnapshotCount: async (documentId: string) => {
      return Array.from(snapshots.values()).filter((s) => s.documentId === documentId).length;
    },
    isAtSnapshotCapacity: async (documentId: string) => {
      const count = Array.from(snapshots.values()).filter(
        (s) => s.documentId === documentId
      ).length;
      return count >= 10;
    },
  };
}

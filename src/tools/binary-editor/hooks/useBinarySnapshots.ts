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
} from "@/tools/binary-editor/lib/storage/snapshots";
import { useSnapshotsBase } from "@/core/hooks/useSnapshotsBase";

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
  /** Why the list could not be read */
  loadError: string | null;
  /** Why the last action on a snapshot failed; the list stands */
  actionError: string | null;
  /** `actionError` as it is now, for a toast raised where the action was awaited */
  lastActionError: () => string | null;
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
   * @returns Whether the snapshot was saved; a failure's reason is in `actionError`
   */
  createSnapshot: (name: string, data: Uint8Array, description?: string) => Promise<boolean>;
  /**
   * Restore data from a snapshot
   * @param snapshotId - ID of the snapshot to restore
   * @returns The restored binary data, or null when the snapshot is unknown or unreadable
   */
  restoreSnapshot: (snapshotId: string) => Promise<Uint8Array | null>;
  /**
   * Delete a snapshot
   * @param snapshotId - ID of the snapshot to delete
   * @returns Whether the snapshot was deleted
   */
  deleteSnapshot: (snapshotId: string) => Promise<boolean>;
  /**
   * Delete all snapshots for this document
   * @returns Whether the snapshots were deleted
   */
  deleteAllSnapshots: () => Promise<boolean>;
  /**
   * Rename a snapshot
   * @param snapshotId - ID of the snapshot
   * @param newName - New name
   * @returns Whether the snapshot was renamed
   */
  renameSnapshot: (snapshotId: string, newName: string) => Promise<boolean>;
}

/**
 * Hook for managing binary document snapshots
 *
 * This is a thin wrapper around useSnapshotsBase that provides
 * binary-editor-specific API for saving and restoring snapshots. Like the
 * base hook and the character editor's wrapper, every action reports its
 * outcome as a result rather than by throwing.
 *
 * @param documentId - ID of the document to manage snapshots for
 * @param options - Optional configuration including storage dependency injection
 */
export function useBinarySnapshots(
  documentId: string | null,
  options?: UseBinarySnapshotsOptions,
): UseBinarySnapshotsResult {
  // Use injected storage or default
  const storage = useMemo(() => options?.storage ?? indexedDBSnapshotStorage, [options?.storage]);

  // Use the base hook for common snapshot logic
  const base = useSnapshotsBase<BinarySnapshot, Uint8Array>({
    entityId: documentId,
    enabled: true,
    storage,
    // The binary editor creates snapshots; its dialog and toasts say so.
    saveVerb: "create",
  });
  const {
    saveNewSnapshot: baseSaveNewSnapshot,
    restore: baseRestore,
    remove: baseRemove,
    removeAll: baseRemoveAll,
    rename: baseRename,
  } = base;

  // Wrap createSnapshot to provide binary-editor-specific API
  const createSnapshotHandler = useCallback(
    async (name: string, data: Uint8Array, description?: string): Promise<boolean> => {
      if (!documentId) return false;
      return baseSaveNewSnapshot(name, () => createBinarySnapshot(documentId, name, data, description));
    },
    [documentId, baseSaveNewSnapshot],
  );

  // Wrap restoreSnapshot to provide binary-editor-specific API
  const restoreSnapshotHandler = useCallback(
    async (snapshotId: string): Promise<Uint8Array | null> => baseRestore(snapshotId, restoreBinarySnapshot),
    [baseRestore],
  );

  return {
    snapshots: base.snapshots,
    loading: base.loading,
    loadError: base.loadError,
    actionError: base.actionError,
    lastActionError: base.lastActionError,
    count: base.count,
    maxSnapshots: base.maxSnapshots,
    isAtCapacity: base.isAtCapacity,
    refresh: base.refresh,
    createSnapshot: createSnapshotHandler,
    restoreSnapshot: restoreSnapshotHandler,
    deleteSnapshot: baseRemove,
    deleteAllSnapshots: baseRemoveAll,
    renameSnapshot: baseRename,
  };
}

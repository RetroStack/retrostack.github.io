/**
 * Generic Snapshots Management Hook
 *
 * Base hook for managing named snapshots across tools.
 * Provides common logic for loading, saving, restoring, deleting,
 * and renaming snapshots with type-safe generic parameters.
 *
 * Tool-specific hooks wrap this with their own types and storage.
 *
 * @module hooks/useSnapshotsBase
 */
"use client";

import { createLogger } from "@/core/lib/log";
import { useState, useCallback, useEffect, useMemo } from "react";
import type { SnapshotBase, ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";
import { errorMessage } from "@/core/lib/errors";

const log = createLogger("snapshots");

/**
 * Options for the useSnapshotsBase hook
 *
 * @template TSnapshot - The snapshot type (extends SnapshotBase)
 */
export interface UseSnapshotsBaseOptions<TSnapshot extends SnapshotBase> {
  /** Entity ID to manage snapshots for (e.g., characterSetId, documentId) */
  entityId: string | null;
  /** Whether snapshots are enabled */
  enabled?: boolean;
  /** Storage implementation for snapshot persistence */
  storage: ISnapshotStorageBase<TSnapshot>;
}

/**
 * Result returned by the useSnapshotsBase hook
 *
 * @template TSnapshot - The snapshot type
 * @template TData - The restored data type (e.g., Character[], Uint8Array)
 */
export interface UseSnapshotsBaseResult<TSnapshot extends SnapshotBase, TData> {
  /** List of snapshots for the current entity */
  snapshots: TSnapshot[];
  /** Whether snapshots are loading */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Save a new snapshot using the provided create function */
  saveNewSnapshot: (name: string, createFn: () => TSnapshot) => Promise<boolean>;
  /** Restore a snapshot using the provided restore function */
  restore: (snapshotId: string, restoreFn: (snapshot: TSnapshot) => TData) => Promise<TData | null>;
  /** Delete a snapshot */
  remove: (snapshotId: string) => Promise<boolean>;
  /** Rename a snapshot */
  rename: (snapshotId: string, newName: string) => Promise<boolean>;
  /** Delete all snapshots for this entity */
  removeAll: () => Promise<boolean>;
  /** Refresh the snapshots list */
  refresh: () => Promise<void>;
  /** Whether at max capacity */
  isAtCapacity: boolean;
  /** Maximum number of snapshots allowed */
  maxSnapshots: number;
  /** Current snapshot count */
  count: number;
}

/**
 * Generic hook for managing snapshots
 *
 * @template TSnapshot - The snapshot type (extends SnapshotBase)
 * @template TData - The type of data restored from a snapshot
 *
 * @example
 * ```typescript
 * // Character editor usage
 * const { snapshots, saveNewSnapshot } = useSnapshotsBase<Snapshot, Character[]>({
 *   entityId: characterSetId,
 *   storage: snapshotStorage,
 * });
 *
 * await saveNewSnapshot("My Snapshot", () => createSnapshot(characterSetId, "My Snapshot", characters, config));
 * ```
 */
export function useSnapshotsBase<TSnapshot extends SnapshotBase, TData>(
  options: UseSnapshotsBaseOptions<TSnapshot>,
): UseSnapshotsBaseResult<TSnapshot, TData> {
  const { entityId, enabled = true, storage } = options;

  const [snapshots, setSnapshots] = useState<TSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxSnapshots = useMemo(() => storage.getMaxSnapshots(), [storage]);

  // Load snapshots when entity changes
  const refresh = useCallback(async () => {
    if (!entityId || !enabled) {
      setSnapshots([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const loaded = await storage.getForEntity(entityId);
      setSnapshots(loaded);
    } catch (e) {
      log.error(`could not load the snapshots of "${entityId}":`, e);
      setError(errorMessage(e, "Failed to load snapshots"));
      setSnapshots([]);
    } finally {
      setLoading(false);
    }
  }, [entityId, enabled, storage]);

  // Load snapshots on mount and when entity changes
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Save a new snapshot
  const saveNewSnapshot = useCallback(
    async (name: string, createFn: () => TSnapshot): Promise<boolean> => {
      if (!entityId) {
        setError("No entity ID");
        return false;
      }

      try {
        const snapshot = createFn();
        await storage.save(snapshot);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not save snapshot "${name}" of "${entityId}":`, e);
        setError(errorMessage(e, "Failed to save snapshot"));
        return false;
      }
    },
    [entityId, refresh, storage],
  );

  // Restore a snapshot
  const restore = useCallback(
    async (snapshotId: string, restoreFn: (snapshot: TSnapshot) => TData): Promise<TData | null> => {
      try {
        const snapshot = snapshots.find((s) => s.id === snapshotId);
        if (!snapshot) {
          setError("Snapshot not found");
          return null;
        }

        const data = restoreFn(snapshot);
        return data;
      } catch (e) {
        log.error(`could not restore snapshot "${snapshotId}" of "${entityId}":`, e);
        setError(errorMessage(e, "Failed to restore snapshot"));
        return null;
      }
    },
    [snapshots, entityId],
  );

  // Delete a snapshot
  const remove = useCallback(
    async (snapshotId: string): Promise<boolean> => {
      try {
        await storage.delete(snapshotId);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not delete snapshot "${snapshotId}" of "${entityId}":`, e);
        setError(errorMessage(e, "Failed to delete snapshot"));
        return false;
      }
    },
    [refresh, storage, entityId],
  );

  // Delete all snapshots for this entity
  const removeAll = useCallback(async (): Promise<boolean> => {
    if (!entityId) return false;

    try {
      await storage.deleteAllForEntity(entityId);
      await refresh();
      return true;
    } catch (e) {
      log.error(`could not delete the snapshots of "${entityId}":`, e);
      setError(errorMessage(e, "Failed to delete all snapshots"));
      return false;
    }
  }, [entityId, refresh, storage]);

  // Rename a snapshot
  const rename = useCallback(
    async (snapshotId: string, newName: string): Promise<boolean> => {
      try {
        await storage.rename(snapshotId, newName);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not rename snapshot "${snapshotId}" of "${entityId}":`, e);
        setError(errorMessage(e, "Failed to rename snapshot"));
        return false;
      }
    },
    [refresh, storage, entityId],
  );

  const count = snapshots.length;
  const isAtCapacity = count >= maxSnapshots;

  // Memoised so wrappers can depend on the result's members without
  // re-creating their own callbacks on every render.
  return useMemo(
    () => ({
      snapshots,
      loading,
      error,
      saveNewSnapshot,
      restore,
      remove,
      rename,
      removeAll,
      refresh,
      isAtCapacity,
      maxSnapshots,
      count,
    }),
    [snapshots, loading, error, saveNewSnapshot, restore, remove, rename, removeAll, refresh, isAtCapacity, maxSnapshots, count],
  );
}

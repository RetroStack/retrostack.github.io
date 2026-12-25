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
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import type { SnapshotBase, ISnapshotStorageBase } from "@/core/lib/storage/snapshotInterfaces";
import { couldNot } from "@/core/lib/storage/storageErrors";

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
  /** What the tool calls taking a snapshot, for the sentence a failure gives: "save" unless it says "create". */
  saveVerb?: string;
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
  /** Why the list could not be read: nothing can be saved to a list that is not known. Cleared when it is read again. */
  loadError: string | null;
  /** Why the last save, restore, rename or delete failed. The list stands; cleared when one succeeds. */
  actionError: string | null;
  /**
   * `actionError` as it is now, for whoever awaited the action: the state
   * above is not there to read until the next render, and a toast is raised
   * before it.
   */
  lastActionError: () => string | null;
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
  const { entityId, enabled = true, storage, saveVerb = "save" } = options;

  const [snapshots, setSnapshots] = useState<TSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  // Two errors, not one: a failed action put the dialogs into "Failed to
  // load", with the list gone and the form locked.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionErrorState] = useState<string | null>(null);
  const actionErrorRef = useRef<string | null>(null);
  const setActionError = useCallback((message: string | null) => {
    actionErrorRef.current = message;
    setActionErrorState(message);
  }, []);
  const lastActionError = useCallback(() => actionErrorRef.current, []);

  const maxSnapshots = useMemo(() => storage.getMaxSnapshots(), [storage]);

  // Load snapshots when entity changes
  const refresh = useCallback(async () => {
    if (!entityId || !enabled) {
      setSnapshots([]);
      return;
    }

    setLoading(true);
    setLoadError(null);

    try {
      const loaded = await storage.getForEntity(entityId);
      setSnapshots(loaded);
    } catch (e) {
      log.error(`could not load the snapshots of "${entityId}":`, e);
      setLoadError(couldNot("load the snapshots", e));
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
        setActionError("Save the document before taking a snapshot.");
        return false;
      }

      try {
        const snapshot = createFn();
        await storage.save(snapshot);
        setActionError(null);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not save snapshot "${name}" of "${entityId}":`, e);
        setActionError(couldNot(`${saveVerb} the snapshot`, e));
        return false;
      }
    },
    [entityId, refresh, storage, setActionError, saveVerb],
  );

  // Restore a snapshot
  const restore = useCallback(
    async (snapshotId: string, restoreFn: (snapshot: TSnapshot) => TData): Promise<TData | null> => {
      try {
        const snapshot = snapshots.find((s) => s.id === snapshotId);
        if (!snapshot) {
          setActionError("That snapshot is no longer there.");
          return null;
        }

        const data = restoreFn(snapshot);
        setActionError(null);
        return data;
      } catch (e) {
        log.error(`could not restore snapshot "${snapshotId}" of "${entityId}":`, e);
        setActionError(couldNot("restore the snapshot", e));
        return null;
      }
    },
    [snapshots, entityId, setActionError],
  );

  // Delete a snapshot
  const remove = useCallback(
    async (snapshotId: string): Promise<boolean> => {
      try {
        await storage.delete(snapshotId);
        setActionError(null);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not delete snapshot "${snapshotId}" of "${entityId}":`, e);
        setActionError(couldNot("delete the snapshot", e));
        return false;
      }
    },
    [refresh, storage, entityId, setActionError],
  );

  // Delete all snapshots for this entity
  const removeAll = useCallback(async (): Promise<boolean> => {
    if (!entityId) return false;

    try {
      await storage.deleteAllForEntity(entityId);
      setActionError(null);
      await refresh();
      return true;
    } catch (e) {
      log.error(`could not delete the snapshots of "${entityId}":`, e);
      setActionError(couldNot("delete the snapshots", e));
      return false;
    }
  }, [entityId, refresh, storage, setActionError]);

  // Rename a snapshot
  const rename = useCallback(
    async (snapshotId: string, newName: string): Promise<boolean> => {
      try {
        await storage.rename(snapshotId, newName);
        setActionError(null);
        await refresh();
        return true;
      } catch (e) {
        log.error(`could not rename snapshot "${snapshotId}" of "${entityId}":`, e);
        setActionError(couldNot("rename the snapshot", e));
        return false;
      }
    },
    [refresh, storage, entityId, setActionError],
  );

  const count = snapshots.length;
  const isAtCapacity = count >= maxSnapshots;

  // Memoised so wrappers can depend on the result's members without
  // re-creating their own callbacks on every render.
  return useMemo(
    () => ({
      snapshots,
      loading,
      loadError,
      actionError,
      lastActionError,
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
    [snapshots, loading, loadError, actionError, lastActionError, saveNewSnapshot, restore, remove, rename, removeAll, refresh, isAtCapacity, maxSnapshots, count],
  );
}

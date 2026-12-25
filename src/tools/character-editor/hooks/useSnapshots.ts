/**
 * Snapshots Management Hook
 *
 * Manages named snapshots of character sets stored in IndexedDB.
 * Snapshots allow users to save and restore multiple versions of their work
 * without creating separate character sets in the library.
 *
 * Features:
 * - Save up to 10 snapshots per character set
 * - Restore to a previous snapshot
 * - Rename and delete snapshots
 * - Capacity tracking and limits
 *
 * Supports dependency injection for testing via ISnapshotStorage.
 *
 * @module hooks/character-editor/useSnapshots
 */
"use client";

import { useCallback, useMemo } from "react";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import {
  createSnapshot,
  restoreSnapshot,
  indexedDBSnapshotStorage,
} from "@/tools/character-editor/lib/storage/snapshots";
import type { ISnapshotStorage, Snapshot } from "@/tools/character-editor/lib/storage/interfaces";
import type { RestoredSnapshot } from "@/tools/character-editor/lib/snapshotRestore";
import { useSnapshotsBase } from "@/core/hooks/useSnapshotsBase";

export interface UseSnapshotsOptions {
  /** Character set ID to manage snapshots for */
  characterSetId: string | null;
  /** Whether snapshots are enabled */
  enabled?: boolean;
  /**
   * Snapshot storage implementation.
   * Defaults to the real IndexedDB storage.
   * Pass a mock implementation for testing.
   */
  storage?: ISnapshotStorage;
}

export interface UseSnapshotsResult {
  /** List of snapshots for the current character set */
  snapshots: Snapshot[];
  /** Whether snapshots are loading */
  loading: boolean;
  /** Why the list could not be read */
  loadError: string | null;
  /** Why the last save, restore, rename or delete failed; the list stands */
  actionError: string | null;
  /** Save a new snapshot */
  saveNewSnapshot: (name: string, characters: Character[], config: CharacterSetConfig) => Promise<boolean>;
  /** Read a snapshot back: its characters, and the dimensions it was taken at */
  restore: (snapshotId: string) => Promise<RestoredSnapshot | null>;
  /** Delete a snapshot */
  remove: (snapshotId: string) => Promise<boolean>;
  /** Rename a snapshot */
  rename: (snapshotId: string, newName: string) => Promise<boolean>;
  /** Refresh the snapshots list */
  refresh: () => Promise<void>;
  /** Whether at max capacity */
  isAtCapacity: boolean;
  /** Maximum number of snapshots allowed */
  maxSnapshots: number;
}

/**
 * Hook for managing snapshots of character sets
 *
 * This is a thin wrapper around useSnapshotsBase that provides
 * character-editor-specific API for saving and restoring snapshots.
 */
export function useSnapshots(options: UseSnapshotsOptions): UseSnapshotsResult {
  const { characterSetId, enabled = true, storage: providedStorage } = options;

  // Use injected storage or default implementation
  const storage = useMemo(() => providedStorage ?? indexedDBSnapshotStorage, [providedStorage]);

  // Use the base hook for common snapshot logic
  const base = useSnapshotsBase<Snapshot, RestoredSnapshot>({
    entityId: characterSetId,
    enabled,
    storage,
  });

  const { saveNewSnapshot: baseSaveNewSnapshot, restore: baseRestore } = base;

  // Wrap saveNewSnapshot to provide character-editor-specific API
  const saveNewSnapshot = useCallback(
    async (name: string, characters: Character[], config: CharacterSetConfig): Promise<boolean> => {
      if (!characterSetId) return false;

      return baseSaveNewSnapshot(name, () => createSnapshot(characterSetId, name, characters, config));
    },
    [characterSetId, baseSaveNewSnapshot],
  );

  // The set may have been resized since the snapshot was taken, so its
  // characters come back with the dimensions they were decoded with.
  const restore = useCallback(
    async (snapshotId: string): Promise<RestoredSnapshot | null> => {
      return baseRestore(snapshotId, (snapshot) => ({ characters: restoreSnapshot(snapshot), config: snapshot.config }));
    },
    [baseRestore],
  );

  return {
    snapshots: base.snapshots,
    loading: base.loading,
    loadError: base.loadError,
    actionError: base.actionError,
    saveNewSnapshot,
    restore,
    remove: base.remove,
    rename: base.rename,
    refresh: base.refresh,
    isAtCapacity: base.isAtCapacity,
    maxSnapshots: base.maxSnapshots,
  };
}

/**
 * Generic Auto-Save Base Hook
 *
 * Provides common auto-save logic that can be wrapped by tool-specific hooks.
 * Handles:
 * - Periodic auto-save on interval when dirty
 * - Save on beforeunload (browser close/refresh)
 * - Recovery data detection on mount
 * - Clear on manual save
 *
 * Tool-specific hooks wrap this with their own serialization and storage keys.
 *
 * @module hooks/useAutoSaveBase
 */
"use client";

import { createLogger } from "@/core/lib/log";
import { useEffect, useCallback, useRef, useState, useMemo } from "react";
import { useTimer } from "@/core/hooks/useTimer";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import type { AutoSaveDataBase } from "@/core/lib/storage/snapshotInterfaces";

const log = createLogger("autosave");

// Re-export for consumers that import from this module
export type { AutoSaveDataBase };

/** Default auto-save interval in milliseconds */
export const DEFAULT_AUTO_SAVE_INTERVAL = 30000; // 30 seconds

/**
 * Options for the useAutoSaveBase hook
 *
 * @template TData - The type of data being auto-saved (extends AutoSaveDataBase)
 */
export interface UseAutoSaveBaseOptions<TData extends AutoSaveDataBase> {
  /** Entity ID being edited (e.g., characterSetId, documentId) */
  entityId: string | null;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Whether auto-save is enabled */
  enabled?: boolean;
  /** Auto-save interval in ms (default: 30000) */
  interval?: number;
  /** Storage key for auto-save data */
  storageKey: string;
  /**
   * Function to create the auto-save data structure.
   * Called when saving. Should return the complete data to save.
   */
  createSaveData: () => TData;
  /**
   * Function to validate recovery data.
   * Return true if the data should be offered for recovery.
   * @param data - Parsed auto-save data
   * @param entityId - Current entity ID
   */
  validateRecoveryData?: (data: TData, entityId: string) => boolean;
  /**
   * Key-value storage implementation.
   * Defaults to localStorage wrapper.
   * Pass a mock implementation for testing.
   */
  kvStorage?: IKeyValueStorage;
}

/**
 * Result returned by the useAutoSaveBase hook
 *
 * @template TData - The type of data being auto-saved
 */
export interface UseAutoSaveBaseResult<TData extends AutoSaveDataBase> {
  /** Whether there's recoverable data */
  hasRecoveryData: boolean;
  /** The recovery data if available */
  recoveryData: TData | null;
  /** Recover the auto-saved data (returns and clears recovery data) */
  recover: () => TData | null;
  /** Discard the recovery data */
  discard: () => void;
  /** Clear auto-save (call after manual save) */
  clearAutoSave: () => void;
  /** Force save now */
  /**
   * Write an auto-save immediately.
   *
   * Returns false if the write failed - most often the storage quota. Callers
   * that can surface it should: a silently failing auto-save means the user's
   * recovery copy is not being written while the UI gives no indication.
   */
  saveNow: () => boolean;
  /** True when the most recent auto-save attempt failed. */
  saveFailed: boolean;
}

/**
 * Default recovery data validator
 * Checks that data matches entity ID and is dirty
 */
function defaultValidateRecoveryData<TData extends AutoSaveDataBase>(data: TData, entityId: string): boolean {
  return data.entityId === entityId && data.isDirty;
}

/**
 * Generic hook for auto-saving editor state
 *
 * @template TData - The type of data being auto-saved (extends AutoSaveDataBase)
 *
 * @example
 * ```typescript
 * // Character editor usage
 * interface CharacterAutoSaveData extends AutoSaveDataBase {
 *   binaryData: string;
 *   config: CharacterSetConfig;
 *   selectedIndex: number;
 * }
 *
 * const autoSave = useAutoSaveBase<CharacterAutoSaveData>({
 *   entityId: characterSetId,
 *   isDirty,
 *   storageKey: CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
 *   createSaveData: () => ({
 *     entityId: characterSetId,
 *     binaryData: serialize(characters),
 *     config,
 *     selectedIndex,
 *     timestamp: Date.now(),
 *     isDirty,
 *   }),
 * });
 * ```
 */
export function useAutoSaveBase<TData extends AutoSaveDataBase>(
  options: UseAutoSaveBaseOptions<TData>,
): UseAutoSaveBaseResult<TData> {
  const {
    entityId,
    isDirty,
    enabled = true,
    interval = DEFAULT_AUTO_SAVE_INTERVAL,
    storageKey,
    createSaveData,
    validateRecoveryData = defaultValidateRecoveryData,
    kvStorage,
  } = options;

  // Use injected storage or default to localStorage wrapper
  const storage = useMemo(() => kvStorage ?? createLocalStorageWrapper(), [kvStorage]);

  const [recoveryData, setRecoveryData] = useState<TData | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const lastSaveRef = useRef<number>(0);
  const saveTimer = useTimer();

  // Check for recovery data on mount
  useEffect(() => {
    if (!entityId) return;

    try {
      const saved = storage.getItem(storageKey);
      if (saved) {
        const data: TData = JSON.parse(saved);
        // Only offer recovery if validation passes
        if (validateRecoveryData(data, entityId)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- Intentional recovery data load
          setRecoveryData(data);
        }
      }
    } catch (error) {
      // Nothing is offered from a copy that cannot be read; it was passed over without a word.
      log.warn(`the copy under "${storageKey}" for "${entityId}" could not be read and is ignored:`, error);
    }
  }, [entityId, storage, storageKey, validateRecoveryData]);

  // Save function
  const saveNow = useCallback((): boolean => {
    if (!entityId || !enabled) return false;

    try {
      const data = createSaveData();
      storage.setItem(storageKey, JSON.stringify(data));
      lastSaveRef.current = Date.now();
      setSaveFailed(false);
      return true;
    } catch (e) {
      // Reported rather than swallowed. The underlying storage wrapper used to
      // absorb quota errors, so this catch never even ran and a full quota was
      // completely invisible.
      log.error(`could not write "${storageKey}" for "${entityId}":`, e);
      setSaveFailed(true);
      return false;
    }
  }, [entityId, enabled, createSaveData, storage, storageKey]);

  // Auto-save on interval when dirty
  useEffect(() => {
    if (!enabled || !isDirty || !entityId) {
      saveTimer.clear();
      return;
    }

    // Schedule next save
    const timeSinceLastSave = Date.now() - lastSaveRef.current;
    const delay = Math.max(0, interval - timeSinceLastSave);

    saveTimer.set(saveNow, delay);
  }, [enabled, isDirty, entityId, saveNow, saveTimer, interval]);

  // Save before unload
  useEffect(() => {
    if (!enabled || !isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      saveNow();
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [enabled, isDirty, saveNow]);

  // Flush a pending save when the component unmounts (a client-side route
  // change): beforeunload does not fire for in-app navigation, and the
  // interval timer's cleanup only cancels what it had not yet written.
  const latestRef = useRef({ enabled, isDirty, entityId, saveNow });
  useEffect(() => {
    latestRef.current = { enabled, isDirty, entityId, saveNow };
  });
  useEffect(
    () => () => {
      const latest = latestRef.current;
      if (latest.enabled && latest.isDirty && latest.entityId) {
        void latest.saveNow();
      }
    },
    [],
  );

  const recover = useCallback((): TData | null => {
    const data = recoveryData;
    setRecoveryData(null);
    return data;
  }, [recoveryData]);

  const discard = useCallback(() => {
    setRecoveryData(null);
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore errors
    }
  }, [storage, storageKey]);

  const clearAutoSave = useCallback(() => {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore errors
    }
  }, [storage, storageKey]);

  // Memoised so wrappers can depend on the result's members without
  // re-creating their own callbacks on every render.
  return useMemo(
    () => ({
      hasRecoveryData: recoveryData !== null,
      recoveryData,
      recover,
      discard,
      clearAutoSave,
      saveNow,
      saveFailed,
    }),
    [recoveryData, recover, discard, clearAutoSave, saveNow, saveFailed],
  );
}

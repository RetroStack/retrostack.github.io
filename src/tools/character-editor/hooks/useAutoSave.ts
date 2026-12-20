/**
 * Auto-Save Hook for Character Editor
 *
 * Automatically saves editor state to localStorage at regular intervals
 * when there are unsaved changes. Provides recovery data for crash protection.
 *
 * Features:
 * - 30-second auto-save interval (when dirty)
 * - Save on beforeunload (browser close/refresh)
 * - Recovery data detection on mount
 * - Clear on manual save
 *
 * This is a thin wrapper around useAutoSaveBase with character-editor-specific
 * serialization and storage key.
 *
 * Supports dependency injection for testing via IKeyValueStorage.
 *
 * @module hooks/character-editor/useAutoSave
 */
"use client";

import { useCallback, useMemo } from "react";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { serializeCharacterRom, binaryToBase64 } from "@/tools/character-editor/lib/import/binary";
import { CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE } from "@/tools/character-editor/lib/storage/keys";
import { type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { useAutoSaveBase, type AutoSaveDataBase, type UseAutoSaveBaseResult } from "@/core/hooks/useAutoSaveBase";

/**
 * Auto-save data structure for character editor
 */
export interface AutoSaveData extends AutoSaveDataBase {
  /** @deprecated Use entityId instead */
  characterSetId: string;
  /** Base64-encoded binary data */
  binaryData: string;
  /** Character set configuration */
  config: CharacterSetConfig;
  /** Currently selected character index */
  selectedIndex: number;
}

export interface UseAutoSaveOptions {
  /** Character set ID being edited */
  characterSetId: string | null;
  /** Current characters */
  characters: Character[];
  /** Current config */
  config: CharacterSetConfig;
  /** Currently selected index */
  selectedIndex: number;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Whether auto-save is enabled */
  enabled?: boolean;
  /**
   * Key-value storage implementation.
   * Defaults to localStorage wrapper.
   * Pass a mock implementation for testing.
   */
  kvStorage?: IKeyValueStorage;
}

export interface UseAutoSaveResult {
  /** Whether there's recoverable data */
  hasRecoveryData: boolean;
  /** The recovery data if available */
  recoveryData: AutoSaveData | null;
  /** Recover the auto-saved data */
  recover: () => AutoSaveData | null;
  /** Discard the recovery data */
  discard: () => void;
  /** Clear auto-save (call after manual save) */
  clearAutoSave: () => void;
  /** Write the recovery copy now; false when it could not be written */
  saveNow: () => boolean;
  /**
   * True while the last attempt to write the recovery copy failed - a full
   * store, say. For the page to tell the user: nothing else will.
   */
  saveFailed: boolean;
}

/**
 * Hook for auto-saving character editor state
 *
 * This is a thin wrapper around useAutoSaveBase that provides
 * character-editor-specific serialization and API.
 */
export function useAutoSave(options: UseAutoSaveOptions): UseAutoSaveResult {
  const { characterSetId, characters, config, selectedIndex, isDirty, enabled = true, kvStorage } = options;

  // Memoize the createSaveData function to avoid unnecessary recreations
  const createSaveData = useCallback((): AutoSaveData => {
    const binaryData = characters.length > 0 ? binaryToBase64(serializeCharacterRom(characters, config)) : "";

    return {
      entityId: characterSetId!,
      characterSetId: characterSetId!, // For backwards compatibility
      binaryData,
      config,
      selectedIndex,
      timestamp: Date.now(),
      isDirty,
    };
  }, [characterSetId, characters, config, selectedIndex, isDirty]);

  // Custom validation that also checks characterSetId field for backwards compatibility
  const validateRecoveryData = useCallback((data: AutoSaveData, entityId: string): boolean => {
    // Check both entityId and legacy characterSetId for backwards compatibility
    const idMatches = data.entityId === entityId || data.characterSetId === entityId;
    return idMatches && data.isDirty;
  }, []);

  // Use the base hook
  const base: UseAutoSaveBaseResult<AutoSaveData> = useAutoSaveBase<AutoSaveData>({
    entityId: characterSetId,
    isDirty,
    enabled: enabled && characters.length > 0,
    storageKey: CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
    createSaveData,
    validateRecoveryData,
    kvStorage,
  });

  // Transform the result to match the expected interface
  // (base uses generic naming, we use character-editor-specific naming)
  const { hasRecoveryData, recoveryData, recover, discard, clearAutoSave, saveNow, saveFailed } = base;
  return useMemo(
    () => ({ hasRecoveryData, recoveryData, recover, discard, clearAutoSave, saveNow, saveFailed }),
    [hasRecoveryData, recoveryData, recover, discard, clearAutoSave, saveNow, saveFailed],
  );
}

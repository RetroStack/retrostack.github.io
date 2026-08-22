/**
 * Auto-save utilities for the Character ROM Editor
 *
 * Provides functions for saving/loading/checking auto-save data
 * used by the editor to recover unsaved work.
 */

import { CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE } from "./keys";
import type { IKeyValueStorage, ICharacterSetStorage, AutoSaveData } from "./interfaces";
import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
import { asyncLocalStorage } from "@/core/lib/storage/interfaces";

/**
 * Default localStorage wrapper that implements IKeyValueStorage
 * Returns a safe wrapper that handles SSR (no window) gracefully
 */
function createLocalStorageWrapper(): IKeyValueStorage {
  return {
    getItem(key: string): string | null {
      if (typeof window === "undefined") return null;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      if (typeof window === "undefined") return;
      // Deliberately NOT wrapped in try/catch. Swallowing the failure here made
      // every caller believe the write succeeded: save() resolved, the editor
      // marked the document clean and cleared its autosave, and the UI reported
      // "Saved successfully" over data that was never persisted - losing it from
      // both places at once. Reads still fail soft below; a failed write must
      // reach the caller.
      localStorage.setItem(key, value);
    },
    removeItem(key: string): void {
      if (typeof window === "undefined") return;
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore errors
      }
    },
  };
}

/** Default key-value storage wrapper (uses localStorage) */
const defaultKvStorage = createLocalStorageWrapper();

/**
 * Save auto-save data to storage
 *
 * @param data The auto-save data to save
 * @param storage Optional key-value storage (defaults to localStorage wrapper)
 */
export function saveAutoSave(data: AutoSaveData, storage: IKeyValueStorage = defaultKvStorage): void {
  try {
    storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to auto-save:", e);
  }
}

/**
 * Get auto-save data from storage
 *
 * @param storage Optional key-value storage (defaults to localStorage wrapper)
 * @returns The auto-save data or null if not found
 */
export function getAutoSave(storage: IKeyValueStorage = defaultKvStorage): AutoSaveData | null {
  try {
    const data = storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
    if (!data) return null;
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/**
 * Clear auto-save data
 *
 * @param storage Optional key-value storage (defaults to localStorage wrapper)
 */
export function clearAutoSave(storage: IKeyValueStorage = defaultKvStorage): void {
  storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
}

/**
 * Check if auto-save data exists and is newer than library version
 *
 * @param characterSetId The character set ID to check
 * @param storage Optional key-value storage (defaults to localStorage wrapper)
 * @param charStorage Character set storage instance for looking up the original
 * @returns true if auto-save data exists and is newer than the stored version
 */
export async function hasNewerAutoSave(
  characterSetId: string,
  storage: IKeyValueStorage = defaultKvStorage,
  charStorage: ICharacterSetStorage,
): Promise<boolean> {
  const autoSave = getAutoSave(storage);
  if (!autoSave || autoSave.characterSetId !== characterSetId) {
    return false;
  }

  const stored = await charStorage.getById(characterSetId);
  if (!stored) {
    // Original doesn't exist anymore, auto-save is orphaned
    return autoSave.isDirty;
  }

  return autoSave.timestamp > stored.metadata.updatedAt && autoSave.isDirty;
}

// =============================================================================
// Async Auto-save Functions (recommended for new code)
// =============================================================================

/**
 * Async auto-save storage interface for character editor
 */
export interface IAsyncAutoSaveStorage {
  hasAutoSave(): Promise<boolean>;
  get(): Promise<AutoSaveData | null>;
  save(data: AutoSaveData): Promise<void>;
  clear(): Promise<void>;
  getTimestamp(): Promise<number | null>;
}

/**
 * Create an async auto-save storage adapter
 *
 * Uses IAsyncKeyValueStorage for all operations, making it easy to
 * migrate to IndexedDB or remote storage in the future.
 *
 * @param storage - Async key-value storage (defaults to asyncLocalStorage)
 * @returns Async auto-save storage implementation
 */
export function createAutoSaveStorage(storage: IAsyncKeyValueStorage = asyncLocalStorage): IAsyncAutoSaveStorage {
  return {
    async hasAutoSave(): Promise<boolean> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
      return data !== null;
    },

    async get(): Promise<AutoSaveData | null> {
      try {
        const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
        if (!data) return null;
        return JSON.parse(data);
      } catch {
        return null;
      }
    },

    async save(data: AutoSaveData): Promise<void> {
      try {
        await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE, JSON.stringify(data));
      } catch (e) {
        console.error("Failed to auto-save:", e);
      }
    },

    async clear(): Promise<void> {
      await storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
    },

    async getTimestamp(): Promise<number | null> {
      const data = await this.get();
      return data?.timestamp ?? null;
    },
  };
}

/** Default async auto-save storage instance */
export const autoSaveStorage = createAutoSaveStorage();

// =============================================================================
// Async Function Wrappers (for direct use)
// =============================================================================

/**
 * Save auto-save data to storage (async version)
 *
 * @param data The auto-save data to save
 * @param storage Optional async key-value storage
 */
export async function saveAutoSaveAsync(
  data: AutoSaveData,
  storage: IAsyncKeyValueStorage = asyncLocalStorage,
): Promise<void> {
  try {
    await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to auto-save:", e);
  }
}

/**
 * Get auto-save data from storage (async version)
 *
 * @param storage Optional async key-value storage
 * @returns The auto-save data or null if not found
 */
export async function getAutoSaveAsync(
  storage: IAsyncKeyValueStorage = asyncLocalStorage,
): Promise<AutoSaveData | null> {
  try {
    const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
    if (!data) return null;
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/**
 * Clear auto-save data (async version)
 *
 * @param storage Optional async key-value storage
 */
export async function clearAutoSaveAsync(storage: IAsyncKeyValueStorage = asyncLocalStorage): Promise<void> {
  await storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE);
}

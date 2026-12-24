/**
 * Binary Editor - settings storage
 *
 * How the hex view is shown and which files were opened most recently, kept
 * in localStorage behind an async key-value interface.
 *
 * @module tools/binary-editor/lib/storage/settings
 */
import type { DisplaySettings } from "@/tools/binary-editor/lib/types";
import {
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  MAX_RECENT_FILES,
} from "@/tools/binary-editor/lib/storage/keys";
import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
import { asyncLocalStorage } from "@/core/lib/storage/interfaces";

/**
 * Recent file entry
 */
export interface RecentFile {
  id: string;
  name: string;
  /** Epoch milliseconds */
  openedAt: number;
}

/**
 * Creates an async settings storage adapter
 *
 * Uses IAsyncKeyValueStorage for all operations, making it easy to
 * replace localStorage with IndexedDB or remote storage in the future.
 *
 * @param storage - Async key-value storage (defaults to asyncLocalStorage)
 */
export function createSettingsStorage(storage: IAsyncKeyValueStorage = asyncLocalStorage) {
  return {
    /**
     * Get display settings
     */
    async getDisplaySettings(): Promise<DisplaySettings | null> {
      const stored = await storage.getItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY);
      if (!stored) return null;

      try {
        return JSON.parse(stored) as DisplaySettings;
      } catch {
        return null;
      }
    },

    /**
     * Save display settings
     */
    async setDisplaySettings(settings: DisplaySettings): Promise<void> {
      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY, JSON.stringify(settings));
    },

    /**
     * Get recent files
     */
    async getRecentFiles(): Promise<RecentFile[]> {
      const stored = await storage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
      if (!stored) return [];

      try {
        return JSON.parse(stored);
      } catch {
        return [];
      }
    },

    /**
     * Add a file to recent files
     */
    async addRecentFile(id: string, name: string): Promise<void> {
      const recent = await this.getRecentFiles();

      // Remove existing entry with same id
      const filtered = recent.filter((f) => f.id !== id);

      // Add to front
      filtered.unshift({ id, name, openedAt: Date.now() });

      // Keep only the most recent
      const limited = filtered.slice(0, MAX_RECENT_FILES);

      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, JSON.stringify(limited));
    },

    /**
     * Clear recent files
     */
    async clearRecentFiles(): Promise<void> {
      await storage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
    },
  };
}

/** Default settings storage instance using async localStorage */
export const settingsStorage = createSettingsStorage();

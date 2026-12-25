/**
 * Binary Editor - settings storage
 *
 * How the hex view is shown, which files were opened most recently and which
 * searches were made, kept in localStorage behind an async key-value
 * interface.
 *
 * @module tools/binary-editor/lib/storage/settings
 */
import type { DisplaySettings, RomTemplate, SearchQuery } from "@/tools/binary-editor/lib/types";
import type { ISettingsStorage, RecentFile } from "@/tools/binary-editor/lib/storage/interfaces";
import {
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY,
  BINARY_EDITOR_STORAGE_KEY_TEMPLATES,
  MAX_RECENT_FILES,
  MAX_SEARCH_HISTORY,
} from "@/tools/binary-editor/lib/storage/keys";
import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
import { asyncLocalStorage } from "@/core/lib/storage/interfaces";

/**
 * Creates an async settings storage adapter
 *
 * Uses IAsyncKeyValueStorage for all operations, making it easy to
 * replace localStorage with IndexedDB or remote storage in the future.
 *
 * @param storage - Async key-value storage (defaults to asyncLocalStorage)
 */
export function createSettingsStorage(storage: IAsyncKeyValueStorage = asyncLocalStorage) {
  /** A stored list, or none when nothing is stored or what is stored is not a list. */
  const listUnder = async <T>(key: string): Promise<T[]> => {
    const stored = await storage.getItem(key);
    if (!stored) return [];
    try {
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };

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
     * Remove one file from recent files
     */
    async removeRecentFile(id: string): Promise<void> {
      const kept = (await this.getRecentFiles()).filter((file) => file.id !== id);
      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, JSON.stringify(kept));
    },

    /**
     * Clear recent files
     */
    async clearRecentFiles(): Promise<void> {
      await storage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
    },

    /**
     * The searches made, the latest first
     */
    getSearchHistory(): Promise<SearchQuery[]> {
      return listUnder<SearchQuery>(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY);
    },

    /**
     * Put a search at the front of the history. The same pattern searched for
     * in the same way is moved there, not listed twice.
     */
    async addSearchHistory(query: SearchQuery): Promise<void> {
      const earlier = (await this.getSearchHistory()).filter((made) => made.type !== query.type || made.pattern !== query.pattern);
      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY, JSON.stringify([query, ...earlier].slice(0, MAX_SEARCH_HISTORY)));
    },

    /**
     * Forget the searches made
     */
    async clearSearchHistory(): Promise<void> {
      await storage.removeItem(BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY);
    },

    /**
     * ROM templates of the user's own. Kept here; no page makes or applies one yet.
     */
    getUserTemplates(): Promise<RomTemplate[]> {
      return listUnder<RomTemplate>(BINARY_EDITOR_STORAGE_KEY_TEMPLATES);
    },

    async setUserTemplates(templates: RomTemplate[]): Promise<void> {
      await storage.setItem(BINARY_EDITOR_STORAGE_KEY_TEMPLATES, JSON.stringify(templates));
    },
  } satisfies ISettingsStorage;
}

/** Default settings storage instance using async localStorage */
export const settingsStorage = createSettingsStorage();

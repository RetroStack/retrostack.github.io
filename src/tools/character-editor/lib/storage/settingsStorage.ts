/**
 * Character Editor Settings Storage
 *
 * Provides async storage for character editor settings.
 * Uses IAsyncKeyValueStorage for all operations, making it easy to
 * migrate to IndexedDB or remote storage in the future.
 *
 * @module lib/character-editor/storage/settingsStorage
 */

import type { IAsyncKeyValueStorage } from "@/core/lib/storage/interfaces";
import { asyncLocalStorage } from "@/core/lib/storage/interfaces";
import {
  CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET,
  CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS,
  CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD,
  CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE,
  CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
} from "./keys";

// =============================================================================
// Types
// =============================================================================

/**
 * Custom color configuration
 */
export interface CustomColors {
  foreground: string;
  background: string;
}

/**
 * CRT simulation settings
 */
export interface CRTSettings {
  enabled: boolean;
  scanlines: boolean;
  curvature: boolean;
  glow: boolean;
  flickerIntensity: number;
}

/**
 * Tips overlay preferences
 */
export interface TipsOverlayPrefs {
  dismissed: boolean;
  lastShownCategory?: string;
}

/**
 * Sort direction
 */
export type SortDirection = "asc" | "desc";

// =============================================================================
// Settings Storage Interface
// =============================================================================

/**
 * Character editor settings storage interface
 */
export interface ICharacterEditorSettingsStorage {
  // Color settings
  getColorPreset(): Promise<string | null>;
  setColorPreset(preset: string): Promise<void>;
  getCustomColors(): Promise<CustomColors | null>;
  setCustomColors(colors: CustomColors): Promise<void>;

  // CRT settings
  getCRTSettings(): Promise<CRTSettings | null>;
  setCRTSettings(settings: CRTSettings): Promise<void>;

  // Library settings
  getSortField(): Promise<string | null>;
  setSortField(field: string): Promise<void>;
  getSortDirection(): Promise<SortDirection | null>;
  setSortDirection(direction: SortDirection): Promise<void>;
  getPageSize(): Promise<number | null>;
  setPageSize(size: number): Promise<void>;

  // Tips overlay
  getTipsOverlayPrefs(): Promise<TipsOverlayPrefs | null>;
  setTipsOverlayPrefs(prefs: TipsOverlayPrefs): Promise<void>;

  // Clear all settings
  clearAll(): Promise<void>;
}

// =============================================================================
// Settings Storage Factory
// =============================================================================

/**
 * Create a character editor settings storage adapter
 *
 * @param storage - Async key-value storage (defaults to asyncLocalStorage)
 * @returns Settings storage implementation
 */
export function createSettingsStorage(
  storage: IAsyncKeyValueStorage = asyncLocalStorage,
): ICharacterEditorSettingsStorage {
  // Helper to safely parse JSON
  const parseJson = <T>(data: string | null): T | null => {
    if (!data) return null;
    try {
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  };

  return {
    // Color settings
    async getColorPreset(): Promise<string | null> {
      return storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET);
    },

    async setColorPreset(preset: string): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET, preset);
    },

    async getCustomColors(): Promise<CustomColors | null> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS);
      return parseJson<CustomColors>(data);
    },

    async setCustomColors(colors: CustomColors): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS, JSON.stringify(colors));
    },

    // CRT settings
    async getCRTSettings(): Promise<CRTSettings | null> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS);
      return parseJson<CRTSettings>(data);
    },

    async setCRTSettings(settings: CRTSettings): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS, JSON.stringify(settings));
    },

    // Library settings
    async getSortField(): Promise<string | null> {
      return storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD);
    },

    async setSortField(field: string): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD, field);
    },

    async getSortDirection(): Promise<SortDirection | null> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION);
      if (data === "asc" || data === "desc") {
        return data;
      }
      return null;
    },

    async setSortDirection(direction: SortDirection): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION, direction);
    },

    async getPageSize(): Promise<number | null> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE);
      if (!data) return null;
      const parsed = parseInt(data, 10);
      return isNaN(parsed) ? null : parsed;
    },

    async setPageSize(size: number): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE, String(size));
    },

    // Tips overlay
    async getTipsOverlayPrefs(): Promise<TipsOverlayPrefs | null> {
      const data = await storage.getItem(CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY);
      return parseJson<TipsOverlayPrefs>(data);
    },

    async setTipsOverlayPrefs(prefs: TipsOverlayPrefs): Promise<void> {
      await storage.setItem(CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY, JSON.stringify(prefs));
    },

    // Clear all settings
    async clearAll(): Promise<void> {
      await Promise.all([
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE),
        storage.removeItem(CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY),
      ]);
    },
  };
}

/**
 * Default settings storage instance using async localStorage
 */
export const settingsStorage = createSettingsStorage();

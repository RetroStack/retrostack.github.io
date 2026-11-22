/**
 * Character ROM Editor - Storage Keys
 *
 * All localStorage and IndexedDB keys for the character editor.
 * Centralizing these ensures consistent naming and makes it easy to
 * find/manage all persisted data.
 *
 * Naming convention:
 * - Editor-specific constants: CHARACTER_EDITOR_<SETTING>
 * - Storage key values: retrostack-character-editor-<setting>, built by the
 *   shared key factories so there is a single authority for the format.
 */

import {
  SHARED_DB_CONFIG,
  CHARACTER_EDITOR_STORES,
  createCommonStorageKeys,
  createStorageKey,
} from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "character-editor";
const commonKeys = createCommonStorageKeys(TOOL_NAME);

// =============================================================================
// Virtual filesystem
// =============================================================================

/**
 * Where the tool saves, and where its Save dialog opens.
 *
 * A default rather than a rule: a set moved elsewhere in the Files browser is
 * still a character set and still shows up in this library, because the library
 * searches by type across the whole filesystem rather than by folder.
 */
export const CHARACTER_SETS_FOLDER = "/Character ROMs";

// =============================================================================
// IndexedDB Configuration (from shared config)
// =============================================================================

/** IndexedDB database name (from shared config) */
export const DB_NAME = SHARED_DB_CONFIG.name;

/** IndexedDB version (from shared config) */
export const DB_VERSION = SHARED_DB_CONFIG.version;

// =============================================================================
// Character Editor IndexedDB Stores (from shared config)
// =============================================================================

/** IndexedDB store for character sets */
export const CHARACTER_EDITOR_STORE_NAME = CHARACTER_EDITOR_STORES.main;

/** IndexedDB store for character editor snapshots */
export const CHARACTER_EDITOR_SNAPSHOTS_STORE = CHARACTER_EDITOR_STORES.snapshots;

// =============================================================================
// Character Editor localStorage Keys
// =============================================================================

/** localStorage fallback key for character sets (when IndexedDB unavailable) */
export const CHARACTER_EDITOR_STORAGE_KEY_FALLBACK = createStorageKey(TOOL_NAME, "sets");

/** localStorage key for auto-save data */
export const CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE = commonKeys.autosave;

/**
 * Which sets saved by an earlier release have been brought into the
 * filesystem, by their old id. See `legacyAdoption.ts`. Never cleared by a
 * reset: without it the same sets would be copied in again.
 */
export const CHARACTER_EDITOR_STORAGE_KEY_VFS_ADOPTION = createStorageKey(TOOL_NAME, "vfs-adoption");

/** localStorage key for selected color preset */
export const CHARACTER_EDITOR_STORAGE_KEY_COLOR_PRESET = createStorageKey(
  TOOL_NAME,
  "color-preset",
);

/** localStorage key for custom colors */
export const CHARACTER_EDITOR_STORAGE_KEY_CUSTOM_COLORS = createStorageKey(
  TOOL_NAME,
  "custom-colors",
);

/** localStorage key for onboarding state */
export const CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING = commonKeys.onboarding;

/** localStorage key for library sort field */
export const CHARACTER_EDITOR_STORAGE_KEY_SORT_FIELD = commonKeys.sortField;

/** localStorage key for library sort direction */
export const CHARACTER_EDITOR_STORAGE_KEY_SORT_DIRECTION = commonKeys.sortDirection;

/** localStorage key for library page size */
export const CHARACTER_EDITOR_STORAGE_KEY_PAGE_SIZE = commonKeys.pageSize;

/** localStorage key for CRT simulation settings */
export const CHARACTER_EDITOR_STORAGE_KEY_CRT_SETTINGS = createStorageKey(
  TOOL_NAME,
  "crt-settings",
);

/** localStorage key for tips overlay preferences */
export const CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY = commonKeys.tipsOverlay;

/**
 * Binary ROM Editor - Storage Keys
 *
 * Centralized storage key definitions for IndexedDB and localStorage.
 * All keys follow the pattern: retrostack-binary-editor-<setting>, built by
 * the shared key factories so there is a single authority for the format.
 */

import { DEFAULT_MAX_SNAPSHOTS } from "@/core/lib/storage/snapshotUtils";
import {
  SHARED_DB_CONFIG,
  BINARY_EDITOR_STORES,
  createCommonStorageKeys,
  createStorageKey,
} from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "binary-editor";
const commonKeys = createCommonStorageKeys(TOOL_NAME);

// =============================================================================
// IndexedDB Configuration (from shared config)
// =============================================================================

/** Shared database name */
export const DB_NAME = SHARED_DB_CONFIG.name;

/** Shared database version */
export const DB_VERSION = SHARED_DB_CONFIG.version;

/**
 * Store name for binary documents in IndexedDB
 * Added to the shared retrostack-web database
 */
export const BINARY_EDITOR_STORE_NAME = BINARY_EDITOR_STORES.main;

/**
 * Store name for auto-save data
 */
export const BINARY_EDITOR_AUTOSAVE_STORE = BINARY_EDITOR_STORES.autosave;

/**
 * Store name for snapshots in IndexedDB
 */
export const BINARY_EDITOR_SNAPSHOTS_STORE = BINARY_EDITOR_STORES.snapshots;

/**
 * Maximum number of snapshots per document.
 * Uses the shared default from snapshotUtils.
 */
export const MAX_SNAPSHOTS_PER_DOCUMENT = DEFAULT_MAX_SNAPSHOTS;

// =============================================================================
// localStorage Keys
// =============================================================================

/**
 * Auto-save key for recovery after crash/close
 */
export const BINARY_EDITOR_STORAGE_KEY_AUTOSAVE = commonKeys.autosave;

/**
 * Display settings (mode, bytes per row, grouping, etc.)
 */
export const BINARY_EDITOR_STORAGE_KEY_DISPLAY = createStorageKey(TOOL_NAME, "display");

/**
 * Recent files list (metadata only, not binary data)
 */
export const BINARY_EDITOR_STORAGE_KEY_RECENT = createStorageKey(TOOL_NAME, "recent");

/**
 * Global bookmarks (not document-specific)
 */
export const BINARY_EDITOR_STORAGE_KEY_BOOKMARKS = createStorageKey(TOOL_NAME, "bookmarks");

/**
 * Search history
 */
export const BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY = createStorageKey(TOOL_NAME, "search-history");

/**
 * User-defined region templates
 */
export const BINARY_EDITOR_STORAGE_KEY_TEMPLATES = createStorageKey(TOOL_NAME, "templates");

/**
 * Editor preferences (keyboard shortcuts, UI options)
 */
export const BINARY_EDITOR_STORAGE_KEY_PREFERENCES = createStorageKey(TOOL_NAME, "preferences");

/**
 * Onboarding/tips state
 */
export const BINARY_EDITOR_STORAGE_KEY_ONBOARDING = commonKeys.onboarding;

/**
 * Tips overlay preferences
 */
export const BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY = commonKeys.tipsOverlay;

/**
 * Library sort field
 */
export const BINARY_EDITOR_STORAGE_KEY_SORT_FIELD = commonKeys.sortField;

/**
 * Library sort direction
 */
export const BINARY_EDITOR_STORAGE_KEY_SORT_DIRECTION = commonKeys.sortDirection;

/**
 * Library page size
 */
export const BINARY_EDITOR_STORAGE_KEY_PAGE_SIZE = commonKeys.pageSize;

/**
 * All localStorage keys used by the binary editor
 * Useful for clearing all editor data
 */
export const ALL_BINARY_EDITOR_STORAGE_KEYS = [
  BINARY_EDITOR_STORAGE_KEY_AUTOSAVE,
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  BINARY_EDITOR_STORAGE_KEY_BOOKMARKS,
  BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY,
  BINARY_EDITOR_STORAGE_KEY_TEMPLATES,
  BINARY_EDITOR_STORAGE_KEY_PREFERENCES,
  BINARY_EDITOR_STORAGE_KEY_ONBOARDING,
  BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
  BINARY_EDITOR_STORAGE_KEY_SORT_FIELD,
  BINARY_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  BINARY_EDITOR_STORAGE_KEY_PAGE_SIZE,
] as const;

// =============================================================================
// sessionStorage Keys (page-to-page handoff within one tab)
// =============================================================================

// The hand-off keys live in core (@/core/lib/storage/keys and
// @/core/lib/rom/handoff): both sides of each hand-off go through the shared
// helpers, and the character editor cannot import from this tool.

/**
 * Maximum number of recent files to store
 */
export const MAX_RECENT_FILES = 10;

/**
 * Maximum number of search history entries
 */
export const MAX_SEARCH_HISTORY = 20;

/**
 * Auto-save interval in milliseconds (30 seconds)
 */
export const AUTO_SAVE_INTERVAL = 30000;

/**
 * Maximum file size in bytes (16 MB)
 * Larger files may cause performance issues
 */
export const MAX_FILE_SIZE = 16 * 1024 * 1024;

/**
 * Largest ROM that can be handed to the editor through sessionStorage.
 *
 * The landing page base64-encodes the file into sessionStorage and navigates.
 * Base64 inflates by 4/3 and the sessionStorage quota is around 5 MB, so the
 * usable ceiling is well below MAX_FILE_SIZE. Opening a file from the library
 * goes through IndexedDB and is not subject to this limit.
 */
export const SESSION_TRANSFER_LIMIT = 3 * 1024 * 1024;

/**
 * Binary ROM Editor - Storage Keys
 *
 * Centralized storage key definitions for IndexedDB and localStorage.
 * All keys follow the pattern: retrostack-binary-editor-<setting>, built by
 * the shared key factories so there is a single authority for the format.
 */

import { DEFAULT_MAX_SNAPSHOTS } from "@/core/lib/storage/snapshotUtils";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { dataTooLargeMessage as imageTooLargeMessage } from "@/core/lib/rom/imageSize";
import {
  BINARY_EDITOR_STORES,
  createCommonStorageKeys,
  createStorageKey,
} from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "binary-editor";
const commonKeys = createCommonStorageKeys(TOOL_NAME);

// =============================================================================
// IndexedDB Configuration (from shared config)
// =============================================================================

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
// The file store
// =============================================================================

/** The type a document is stored under, and the tool that wrote it. */
export const BINARY_DOCUMENT_TYPE_ID = "binary-rom";
export const BINARY_DOCUMENT_TOOL_ID = "binary-editor";

/**
 * Where a new document is put: the Binary ROM type's own folder in Files.
 * A document saved before goes back to wherever its file is now.
 */
export const BINARY_DOCUMENTS_FOLDER = "/Binary ROMs";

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
 * Search history
 */
export const BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY = createStorageKey(TOOL_NAME, "search-history");

/**
 * User-defined region templates
 */
export const BINARY_EDITOR_STORAGE_KEY_TEMPLATES = createStorageKey(TOOL_NAME, "templates");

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
 * Which documents saved by an earlier release have been brought into the file
 * store. See `legacyAdoption.ts`. Not among the keys below, and never cleared
 * by a reset: without it a document deleted since would be brought back.
 */
export const BINARY_EDITOR_STORAGE_KEY_VFS_ADOPTION = createStorageKey(TOOL_NAME, "vfs-adoption");

/**
 * All localStorage keys used by the binary editor
 * Useful for clearing all editor data
 */
export const ALL_BINARY_EDITOR_STORAGE_KEYS = [
  BINARY_EDITOR_STORAGE_KEY_AUTOSAVE,
  BINARY_EDITOR_STORAGE_KEY_DISPLAY,
  BINARY_EDITOR_STORAGE_KEY_RECENT,
  BINARY_EDITOR_STORAGE_KEY_SEARCH_HISTORY,
  BINARY_EDITOR_STORAGE_KEY_TEMPLATES,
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
 * The database the binary editor had to itself before it shared one. Its
 * documents are moved across once, and then it is deleted.
 */
export const LEGACY_DB_NAME = "retrostack-binary-editor";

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
 * usable ceiling is well below MAX_FILE_SIZE. A larger file is saved to the
 * library and opened from there, which goes through IndexedDB and is not
 * subject to this limit (`openFileInEditor`).
 */
export const SESSION_TRANSFER_LIMIT = 3 * 1024 * 1024;

/** What to say of a region too large to hand to the Character ROM Editor. */
export function handoffTooLargeMessage(): string {
  return `This region is too large to open this way. Try a region under ${formatFileSize(SESSION_TRANSFER_LIMIT)}.`;
}

/** What an importer says of a file whose data would come to more than the editor opens. */
export function dataTooLargeMessage(bytes: number): string {
  return imageTooLargeMessage(bytes, MAX_FILE_SIZE);
}

/**
 * Storage Key Generator
 *
 * Factory function for creating consistent storage keys across tools.
 * Provides common key patterns that all tools use, ensuring consistency.
 *
 * @module lib/storage/keyGenerator
 */

/**
 * Common storage keys shared by most tools
 */
export interface CommonStorageKeys {
  /** Auto-save key for crash recovery */
  autosave: string;
  /** Onboarding/tutorial state */
  onboarding: string;
  /** Tips overlay preferences */
  tipsOverlay: string;
  /** Sort field preference */
  sortField: string;
  /** Sort direction preference */
  sortDirection: string;
  /** Page size preference */
  pageSize: string;
  /** View mode preference (grid/list) */
  viewMode: string;
}

/**
 * Create common storage keys for a tool
 *
 * All keys follow the pattern: `retrostack-<toolName>-<keyName>`
 *
 * @param toolName - The tool identifier (e.g., "character-editor", "binary-editor")
 * @returns Object with common storage keys
 *
 * @example
 * ```typescript
 * // Create keys for character editor
 * const keys = createCommonStorageKeys("character-editor");
 * // keys.autosave = "retrostack-character-editor-autosave"
 * // keys.onboarding = "retrostack-character-editor-onboarding"
 *
 * // Create keys for binary editor
 * const keys = createCommonStorageKeys("binary-editor");
 * // keys.autosave = "retrostack-binary-editor-autosave"
 * ```
 */
export function createCommonStorageKeys(toolName: string): CommonStorageKeys {
  const prefix = `retrostack-${toolName}`;

  return {
    autosave: `${prefix}-autosave`,
    onboarding: `${prefix}-onboarding`,
    tipsOverlay: `${prefix}-tips-overlay`,
    sortField: `${prefix}-sort-field`,
    sortDirection: `${prefix}-sort-direction`,
    pageSize: `${prefix}-page-size`,
    viewMode: `${prefix}-view-mode`,
  };
}

/**
 * Create a custom storage key with the standard prefix
 *
 * @param toolName - The tool identifier
 * @param keyName - The specific key name (will be kebab-cased)
 * @returns The full storage key
 *
 * @example
 * ```typescript
 * createStorageKey("character-editor", "color-preset")
 * // Returns: "retrostack-character-editor-color-preset"
 *
 * createStorageKey("binary-editor", "display")
 * // Returns: "retrostack-binary-editor-display"
 * ```
 */
export function createStorageKey(toolName: string, keyName: string): string {
  return `retrostack-${toolName}-${keyName}`;
}

/**
 * Create an entity-specific storage key
 *
 * Useful for per-document or per-entity storage.
 *
 * @param toolName - The tool identifier
 * @param entityId - The entity identifier
 * @param keyName - The specific key name
 * @returns The full storage key
 *
 * @example
 * ```typescript
 * createEntityStorageKey("binary-editor", "doc-123", "bookmarks")
 * // Returns: "retrostack-binary-editor-doc-123-bookmarks"
 * ```
 */
export function createEntityStorageKey(
  toolName: string,
  entityId: string,
  keyName: string
): string {
  return `retrostack-${toolName}-${entityId}-${keyName}`;
}

/**
 * Common IndexedDB store name patterns
 */
export interface CommonStoreNames {
  /** Main data store */
  main: string;
  /** Snapshots store */
  snapshots: string;
  /** Auto-save store (if separate from localStorage) */
  autosave: string;
}

/**
 * Create common IndexedDB store names for a tool
 *
 * @param toolName - The tool identifier
 * @param mainStoreSuffix - Suffix for main store (default: "sets")
 * @returns Object with store names
 *
 * @example
 * ```typescript
 * const stores = createCommonStoreNames("character-editor");
 * // stores.main = "character-editor-sets"
 * // stores.snapshots = "character-editor-snapshots"
 *
 * const binaryStores = createCommonStoreNames("binary-editor", "documents");
 * // binaryStores.main = "binary-editor-documents"
 * ```
 */
export function createCommonStoreNames(
  toolName: string,
  mainStoreSuffix: string = "sets"
): CommonStoreNames {
  return {
    main: `${toolName}-${mainStoreSuffix}`,
    snapshots: `${toolName}-snapshots`,
    autosave: `${toolName}-autosave`,
  };
}

// =============================================================================
// Tool-specific Store Names (pre-defined for consistency)
// =============================================================================

/** Character Editor IndexedDB store names */
export const CHARACTER_EDITOR_STORES = createCommonStoreNames("character-editor", "sets");

/** Binary Editor IndexedDB store names */
export const BINARY_EDITOR_STORES = createCommonStoreNames("binary-editor", "documents");

/** Chiptune Studio IndexedDB store names */
export const CHIPTUNE_STORES = createCommonStoreNames("chiptune", "songs");

/**
 * Virtual filesystem store names.
 *
 * Three stores rather than one, because browsing has to stay fast at thousands
 * of files: `nodes` holds small fixed-size records and is read whole on open,
 * while `content` and `meta` are only touched when a file is actually opened.
 * Not built through createCommonStoreNames - the filesystem is not a tool and
 * has no main/snapshots/autosave shape.
 */
export const VFS_STORES = {
  nodes: "vfs-nodes",
  content: "vfs-content",
  meta: "vfs-meta",
} as const;

/** All store names used in the shared database */
// Deliberately omits CHARACTER_EDITOR_STORES.autosave and
// CHIPTUNE_STORES.autosave: no upgrade handler creates them and nothing reads
// or writes them. Both tools keep their autosave in localStorage, under their
// own *_STORAGE_KEY_AUTOSAVE key.
export const ALL_STORE_NAMES = [
  CHARACTER_EDITOR_STORES.main,
  CHARACTER_EDITOR_STORES.snapshots,
  BINARY_EDITOR_STORES.main,
  BINARY_EDITOR_STORES.snapshots,
  BINARY_EDITOR_STORES.autosave,
  CHIPTUNE_STORES.main,
  CHIPTUNE_STORES.snapshots,
  VFS_STORES.nodes,
  VFS_STORES.content,
  VFS_STORES.meta,
] as const;

/**
 * Shared IndexedDB configuration
 *
 * All tools use this single database. Bump version when schema changes.
 */
export const SHARED_DB_CONFIG = {
  /** Database name - single shared database for all tools */
  name: "retrostack-web",
  /**
   * Current database version - bump when schema changes
   * Version history:
   * - 9: Initial shared version
   * - 10: Character editor updates
   * - 11: Unified storage (binary editor migrated to shared DB)
   * - 12: Ensure all binary editor stores exist
   * - 13: Add missing indexes to snapshots store
   * - 14: Single schema authority. Repairs databases created by the
   *       character editor's former private upgrade handler, which left the
   *       binary editor's stores absent at version 13 with no upgrade left
   *       to create them.
   * - 15: Add Chiptune Studio's song and snapshot stores.
   * - 16: Add the virtual filesystem's node, content and metadata stores.
   *       Purely additive: the per-tool stores stay until every tool has been
   *       moved across, so a bad rewiring can be reverted with its data still
   *       reachable.
   */
  version: 16,
} as const;

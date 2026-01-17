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
 * @returns Object with store names
 *
 * @example
 * ```typescript
 * const stores = createCommonStoreNames("character-editor");
 * // stores.main = "character-editor-sets"
 * // stores.snapshots = "character-editor-snapshots"
 * ```
 */
export function createCommonStoreNames(toolName: string): CommonStoreNames {
  return {
    main: `${toolName}-sets`,
    snapshots: `${toolName}-snapshots`,
    autosave: `${toolName}-autosave`,
  };
}

/**
 * Shared IndexedDB configuration
 */
export const SHARED_DB_CONFIG = {
  /** Database name */
  name: "retrostack-web",
  /** Current database version - bump when schema changes */
  version: 9,
} as const;

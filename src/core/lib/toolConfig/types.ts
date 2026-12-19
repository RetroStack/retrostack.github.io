/**
 * Tool Configuration Types
 *
 * Defines the configuration interface for editor tools, enabling
 * tool-specific hooks to share code while respecting different storage keys and paths.
 *
 * @module core/lib/toolConfig/types
 */

import type { DatabaseCorruptionState } from "@/core/hooks/useDatabaseCorruption";

/**
 * Corruption state callback type for database corruption tracking
 */
export type CorruptionCallback = (state: DatabaseCorruptionState) => void;

/**
 * Database corruption handlers for a tool
 */
export interface ToolDatabaseHandlers {
  /** Subscribe to database corruption events */
  onDatabaseCorruption: (callback: CorruptionCallback) => () => void;
  /** Get current corruption state */
  getDatabaseCorruptionState: () => DatabaseCorruptionState;
  /** Reset the database to recover from corruption */
  resetDatabase: () => Promise<void>;
}

/**
 * Storage key configuration for a tool
 */
export interface ToolStorageConfig {
  /** localStorage key for tips overlay preferences */
  tipsOverlay: string;
  /** localStorage key for auto-save data */
  autosave: string;
  /** localStorage key for onboarding tour state */
  onboarding: string;
}

/**
 * Navigation path configuration for a tool
 */
export interface ToolNavigationConfig {
  /** Base path for the tool (e.g., "/tools/character-rom-editor") */
  basePath: string;
  /** Edit page path (e.g., "/tools/character-rom-editor/edit") */
  editPath: string;
}

/**
 * Complete configuration for an editor tool
 */
export interface ToolConfig {
  /** Unique identifier for the tool */
  id: string;
  /** Display name for the tool */
  displayName: string;
  /**
   * What the tool's database reset deletes, one line each, as the corruption
   * dialog lists it. It has to be what `databaseHandlers.resetDatabase` really
   * does: the user decides whether to press the button on the strength of it.
   */
  resetEffects: readonly string[];
  /** Navigation paths */
  navigation: ToolNavigationConfig;
  /** Storage keys */
  storage: ToolStorageConfig;
  /** Database corruption handlers */
  databaseHandlers: ToolDatabaseHandlers;
}

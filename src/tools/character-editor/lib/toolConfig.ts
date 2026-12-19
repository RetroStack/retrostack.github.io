/**
 * Character Editor Tool Configuration
 *
 * Provides the configuration for the character editor tool,
 * used by the unified hooks in useToolContext.
 *
 * @module tools/character-editor/lib/toolConfig
 */

import type { ToolConfig } from "@/core/lib/toolConfig/types";
import {
  CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
  CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING,
  CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
} from "@/tools/character-editor/lib/storage/keys";
import {
  onDatabaseCorruption,
  getDatabaseCorruptionState,
  resetDatabase,
} from "@/tools/character-editor/lib/storage/storage";

/**
 * Character Editor tool configuration
 */
export const characterEditorConfig: ToolConfig = {
  id: "character-editor",
  displayName: "Character ROM Editor",
  // The sets themselves are files and are not touched; see resetDatabase.
  resetEffects: [
    "Delete the snapshots of your character sets",
    "Delete the copy of unsaved changes kept for recovery",
  ],
  navigation: {
    basePath: "/tools/character-rom-editor",
    editPath: "/tools/character-rom-editor/edit",
  },
  storage: {
    tipsOverlay: CHARACTER_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
    autosave: CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
    onboarding: CHARACTER_EDITOR_STORAGE_KEY_ONBOARDING,
  },
  databaseHandlers: {
    onDatabaseCorruption,
    getDatabaseCorruptionState,
    resetDatabase,
  },
};

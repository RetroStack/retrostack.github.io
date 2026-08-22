/**
 * Binary Editor Tool Configuration
 *
 * Provides the configuration for the binary editor tool,
 * used by the unified hooks in useToolContext.
 *
 * @module tools/binary-editor/lib/toolConfig
 */

import type { ToolConfig } from "@/core/lib/toolConfig/types";
import {
  BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
  BINARY_EDITOR_STORAGE_KEY_AUTOSAVE,
} from "@/tools/binary-editor/lib/storage/keys";
import {
  onDatabaseCorruption,
  getDatabaseCorruptionState,
  resetDatabase,
} from "@/tools/binary-editor/lib/storage/storage";

/**
 * Binary Editor tool configuration
 */
export const binaryEditorConfig: ToolConfig = {
  id: "binary-editor",
  displayName: "Binary ROM Editor",
  itemNoun: "binary documents",
  navigation: {
    basePath: "/tools/binary-rom-editor",
    editPath: "/tools/binary-rom-editor/edit",
  },
  storage: {
    tipsOverlay: BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY,
    autosave: BINARY_EDITOR_STORAGE_KEY_AUTOSAVE,
  },
  databaseHandlers: {
    onDatabaseCorruption,
    getDatabaseCorruptionState,
    resetDatabase,
  },
};

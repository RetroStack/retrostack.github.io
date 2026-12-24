/**
 * Tool configuration for Chiptune Studio.
 *
 * Feeds `ToolProvider`, which is what lets the shared tips overlay, onboarding
 * tour, editor-return and database-corruption hooks work without a per-tool
 * wrapper each.
 *
 * This module carries function properties, so it can only be imported from a
 * client component — see `ChiptuneToolWrapper`.
 */

import type { ToolConfig } from "@/core/lib/toolConfig/types";
import {
  CHIPTUNE_STORAGE_KEY_AUTOSAVE,
  CHIPTUNE_STORAGE_KEY_ONBOARDING,
  CHIPTUNE_STORAGE_KEY_TIPS_OVERLAY,
} from "@/tools/chiptune/lib/storage/keys";
import {
  getDatabaseCorruptionState,
  onDatabaseCorruption,
  resetDatabase,
} from "@/tools/chiptune/lib/storage/storage";

/** Route the tool lives at. Kept here so navigation cannot drift from the config. */
export const CHIPTUNE_BASE_PATH = "/tools/chiptune-studio";
export const CHIPTUNE_EDIT_PATH = `${CHIPTUNE_BASE_PATH}/edit`;

/** Where a song opens in the editor. */
export const editHref = (id: string) => `${CHIPTUNE_EDIT_PATH}/?id=${id}`;

export const chiptuneToolConfig: ToolConfig = {
  id: "chiptune",
  displayName: "Chiptune Studio",
  resetEffects: [
    "Delete all locally stored songs and their snapshots",
    "Delete the copy of unsaved changes kept for recovery",
    "Restore the example songs",
  ],
  navigation: {
    basePath: CHIPTUNE_BASE_PATH,
    editPath: CHIPTUNE_EDIT_PATH,
  },
  storage: {
    tipsOverlay: CHIPTUNE_STORAGE_KEY_TIPS_OVERLAY,
    autosave: CHIPTUNE_STORAGE_KEY_AUTOSAVE,
    onboarding: CHIPTUNE_STORAGE_KEY_ONBOARDING,
  },
  databaseHandlers: {
    onDatabaseCorruption,
    getDatabaseCorruptionState,
    resetDatabase,
  },
};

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

/** Where a song opens in the editor. An id is written as one value of the address, whatever is in it. */
export const editHref = (id: string) => `${CHIPTUNE_EDIT_PATH}/?id=${encodeURIComponent(id)}`;

/** Where songs are exported: one id, or several joined by commas, which the address keeps as they are. */
export const exportHref = (ids: readonly string[]) => `${CHIPTUNE_BASE_PATH}/export/?id=${ids.map(encodeURIComponent).join(",")}`;

export const chiptuneToolConfig: ToolConfig = {
  id: "chiptune",
  displayName: "Chiptune Studio",
  resetEffects: [
    "Delete the snapshots of your songs",
    "Delete the copy of unsaved changes kept for recovery",
  ],
  navigation: {
    basePath: CHIPTUNE_BASE_PATH,
    editPath: CHIPTUNE_EDIT_PATH,
  },
  storage: {
    tipsOverlay: CHIPTUNE_STORAGE_KEY_TIPS_OVERLAY,
    onboarding: CHIPTUNE_STORAGE_KEY_ONBOARDING,
  },
  databaseHandlers: {
    onDatabaseCorruption,
    getDatabaseCorruptionState,
    resetDatabase,
  },
};

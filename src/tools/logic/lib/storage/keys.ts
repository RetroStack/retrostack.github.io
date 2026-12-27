/**
 * Storage keys for the Logic Simulator.
 *
 * The editor has no library: a sheet is a file the user saves and opens. What
 * it keeps in the browser is the recovery copy of a sheet with unsaved work.
 */

import { createStorageKey } from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "logic";

/** The recovery copy of the sheet in the editor, written while it has unsaved work. */
export const LOGIC_STORAGE_KEY_AUTOSAVE = createStorageKey(TOOL_NAME, "autosave");

/** The type a sheet is saved as in Files, and the tool that wrote it. */
export const LOGIC_SCHEMATIC_TYPE_ID = "schematic";
export const LOGIC_TOOL_ID = "logic";

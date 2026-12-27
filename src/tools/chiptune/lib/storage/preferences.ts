/**
 * The scope's and the editor's preferences, remembered per browser.
 *
 * Like the quality tier, these belong to the person at the machine and not to
 * a song: the colour the scope is drawn in, and the snap and note length the
 * piano roll was last used with. A stored value is checked part by part on the
 * way in, so one bad part falls back to its default and the rest stand.
 */

import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { SNAP_DIVISIONS } from "@/tools/chiptune/lib/clipDrag";
import { MAX_PATTERN_ROWS } from "@/tools/chiptune/lib/model/validate";
import { DEFAULT_PHOSPHOR_ID, SCOPE_PHOSPHORS, type ScopeMode } from "@/tools/chiptune/lib/scopePalette";
import { CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, CHIPTUNE_STORAGE_KEY_SCOPE_PRESET } from "@/tools/chiptune/lib/storage/keys";

/** What a preference needs of a store. A `Storage` and the shared wrapper both fit. */
type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

export interface ScopePreference {
  mode: ScopeMode;
  phosphorId: string;
}

export interface EditorPreferences {
  /** Rows the roll and the timeline snap to; 0 is off. */
  snapDivision: number;
  /** Rows a drawn note takes: the length of the last one drawn or resized. */
  defaultNoteLength: number;
}

export const DEFAULT_SCOPE_PREFERENCE: ScopePreference = { mode: "wave", phosphorId: DEFAULT_PHOSPHOR_ID };

export const DEFAULT_EDITOR_PREFERENCES: EditorPreferences = { snapDivision: 4, defaultNoteLength: 4 };

const SCOPE_MODES: readonly ScopeMode[] = ["wave", "spectrum"];

/** The stored object under a key, or nothing where it is absent, unreadable or not an object. */
function readRecord(key: string, storage?: PreferenceStorage): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse((storage ?? createLocalStorageWrapper()).getItem(key) ?? "null");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function writeRecord(key: string, value: object, storage?: PreferenceStorage): void {
  try {
    (storage ?? createLocalStorageWrapper()).setItem(key, JSON.stringify(value));
  } catch {
    // A full or disabled store is not worth failing the editor over.
  }
}

export function readScopePreference(storage?: PreferenceStorage): ScopePreference {
  const { mode, phosphorId } = readRecord(CHIPTUNE_STORAGE_KEY_SCOPE_PRESET, storage);
  return {
    mode: SCOPE_MODES.find((known) => known === mode) ?? DEFAULT_SCOPE_PREFERENCE.mode,
    phosphorId: SCOPE_PHOSPHORS.find((preset) => preset.id === phosphorId)?.id ?? DEFAULT_SCOPE_PREFERENCE.phosphorId,
  };
}

export function writeScopePreference(preference: ScopePreference, storage?: PreferenceStorage): void {
  writeRecord(CHIPTUNE_STORAGE_KEY_SCOPE_PRESET, preference, storage);
}

export function readEditorPreferences(storage?: PreferenceStorage): EditorPreferences {
  const { snapDivision, defaultNoteLength } = readRecord(CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, storage);
  const isNoteLength = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_PATTERN_ROWS;
  return {
    snapDivision: SNAP_DIVISIONS.find((division) => division === snapDivision) ?? DEFAULT_EDITOR_PREFERENCES.snapDivision,
    defaultNoteLength: isNoteLength(defaultNoteLength) ? defaultNoteLength : DEFAULT_EDITOR_PREFERENCES.defaultNoteLength,
  };
}

export function writeEditorPreferences(preferences: EditorPreferences, storage?: PreferenceStorage): void {
  writeRecord(CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, preferences, storage);
}

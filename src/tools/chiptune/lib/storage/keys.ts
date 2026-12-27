/**
 * Storage keys and store names for Chiptune Studio.
 *
 * Everything derives from the shared generators so the tool cannot drift from
 * the `retrostack-<tool>-<setting>` convention, and the store names and database
 * version come from the single schema authority rather than being restated here.
 */

import { CHIPTUNE_STORES, createCommonStorageKeys, createStorageKey } from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "chiptune";
const commonKeys = createCommonStorageKeys(TOOL_NAME);

export const CHIPTUNE_STORE_NAME = CHIPTUNE_STORES.main;
export const CHIPTUNE_SNAPSHOTS_STORE = CHIPTUNE_STORES.snapshots;

/** The type a song is stored under in the file store, and the tool that wrote it. */
export const CHIPTUNE_SONG_TYPE_ID = "song";
export const CHIPTUNE_SONG_TOOL_ID = "chiptune";

/**
 * Where a new song is put: the Song type's own folder in Files. A song saved
 * before goes back to wherever its file is now.
 */
export const CHIPTUNE_SONGS_FOLDER = "/Songs";

/**
 * Which songs of the old store have been brought into the file store. See
 * `legacyAdoption.ts`. Never cleared by a reset: without it a song deleted
 * since would be brought back.
 */
export const CHIPTUNE_STORAGE_KEY_VFS_ADOPTION = createStorageKey(TOOL_NAME, "vfs-adoption");

/** Where songs go when IndexedDB is unavailable. */
export const CHIPTUNE_STORAGE_KEY_FALLBACK = createStorageKey(TOOL_NAME, "songs");

export const CHIPTUNE_STORAGE_KEY_AUTOSAVE = commonKeys.autosave;
export const CHIPTUNE_STORAGE_KEY_ONBOARDING = commonKeys.onboarding;
export const CHIPTUNE_STORAGE_KEY_TIPS_OVERLAY = commonKeys.tipsOverlay;
export const CHIPTUNE_STORAGE_KEY_SORT_FIELD = commonKeys.sortField;
export const CHIPTUNE_STORAGE_KEY_SORT_DIRECTION = commonKeys.sortDirection;
export const CHIPTUNE_STORAGE_KEY_PAGE_SIZE = commonKeys.pageSize;
/** Reserved: the library's view mode is not stored until core `useLibraryPageState` takes a key. */
export const CHIPTUNE_STORAGE_KEY_VIEW_MODE = commonKeys.viewMode;

/** Playback quality tier, remembered per browser rather than per song. */
export const CHIPTUNE_STORAGE_KEY_QUALITY = createStorageKey(TOOL_NAME, "quality");

/** The scope's mode and phosphor colour (`lib/storage/preferences.ts`). */
export const CHIPTUNE_STORAGE_KEY_SCOPE_PRESET = createStorageKey(TOOL_NAME, "scope-preset");

/** Which version of the built-in songs has been seeded into the library. */
export const CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION = createStorageKey(TOOL_NAME, "builtin-version");

/** Last-used note length and snap division in the piano roll (`lib/storage/preferences.ts`). */
export const CHIPTUNE_STORAGE_KEY_EDITOR_PREFS = createStorageKey(TOOL_NAME, "editor-prefs");

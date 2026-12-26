/**
 * Core storage keys
 *
 * Keys owned by shared code: site-wide preferences and the sessionStorage
 * hand-off between tools. Each tool keeps its own keys in its
 * `lib/storage/keys.ts`; these are the ones no single tool owns.
 *
 * @module core/lib/storage/keys
 */

// =============================================================================
// localStorage
// =============================================================================

/** Theme choice ("dark" | "light") */
export const CORE_STORAGE_KEY_THEME = "retrostack-theme";

/** Owner mode flag (see useOwnerMode) */
export const CORE_STORAGE_KEY_OWNER_MODE = "retrostack-owner-mode";

/** The first-run storage notice has been shown */
export const CORE_STORAGE_KEY_STORAGE_INFO_SHOWN = "retrostack-storage-info-shown";

/** Screensaver preferences: enabled, timeout, drive letter (see core/screensaver) */
export const CORE_STORAGE_KEY_SCREENSAVER = "retrostack-screensaver";

/** The assistant's chosen model, by id (see core/agent/assistant) */
export const CORE_STORAGE_KEY_ASSISTANT_MODEL = "retrostack-assistant-model";

/** WebLLM ids of the assistant builds this browser downloaded, so the panel knows without starting the worker */
export const CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED = "retrostack-assistant-downloaded";

/** "true" offers the assistant in an automated browser, which otherwise never sees it; set by the e2e specs that test it */
export const CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER = "retrostack-assistant-webdriver";

// =============================================================================
// sessionStorage (page-to-page hand-off within one tab)
// =============================================================================

/** Base64 ROM handed to the binary editor, read once on arrival */
export const ROM_HANDOFF_SESSION_KEY_PENDING_FILE = "binary-editor-pending-file";

/** File name accompanying ROM_HANDOFF_SESSION_KEY_PENDING_FILE */
export const ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME = "binary-editor-pending-filename";

/** Where the staged file said its bytes go, as JSON; absent for a file that said nothing */
export const ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES = "binary-editor-pending-addresses";

/**
 * A character-ROM region handed from the binary editor to the character
 * editor (see core/lib/rom/handoff).
 *
 * Unprefixed and unchanged from when it lived in the binary editor's keys
 * module: renaming it would strand a hand-off written by a tab that loaded
 * before a deploy.
 */
export const ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION = "binary-editor-to-char-editor";

/**
 * A file the library does not hold, kept while a region of it is in the
 * character editor so that "Back to Binary Editor" has a file to come back
 * to. Apart from the pending-file keys on purpose: a file kept for a way back
 * that was never taken must not open in place of the next new document.
 */
export const ROM_HANDOFF_SESSION_KEY_RETURN_FILE = "binary-editor-return-file";

/**
 * Storage keys for the GAL Assembler.
 *
 * Derived from the shared generator so the tool cannot drift from the
 * `retrostack-<tool>-<setting>` convention.
 */

import { createStorageKey } from "@/core/lib/storage/keyGenerator";

const TOOL_NAME = "gal";

/** The `.pld` source currently in the editor. */
export const GAL_STORAGE_KEY_SOURCE = createStorageKey(TOOL_NAME, "source");

/** Whether the JEDEC file is written with its security fuse set: "true" or "false". */
export const GAL_STORAGE_KEY_SECURITY_FUSE = createStorageKey(TOOL_NAME, "security-fuse");

/** The id of the file in Files the source belongs to, kept so that a reload finds it again. */
export const GAL_STORAGE_KEY_OPEN_FILE = createStorageKey(TOOL_NAME, "open-file");

/** The type the source is saved as in Files, and the tool that wrote it. */
export const GAL_SOURCE_TYPE_ID = "gal-source";
export const GAL_TOOL_ID = "gal";

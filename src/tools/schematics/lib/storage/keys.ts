/**
 * Storage keys for the KiCad Viewer.
 *
 * The projects themselves are .kicad.json files in the virtual file system; these are the
 * library's per-browser preferences, from the shared generator so they follow the
 * `retrostack-<tool>-<setting>` convention.
 */

import { createCommonStorageKeys } from "@/core/lib/storage/keyGenerator";

const commonKeys = createCommonStorageKeys("schematics");

export const SCHEMATICS_STORAGE_KEY_SORT_FIELD = commonKeys.sortField;
export const SCHEMATICS_STORAGE_KEY_SORT_DIRECTION = commonKeys.sortDirection;
export const SCHEMATICS_STORAGE_KEY_PAGE_SIZE = commonKeys.pageSize;

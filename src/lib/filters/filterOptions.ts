/**
 * Shared Filter Options
 *
 * Common filter dropdown options used across tools.
 * These are the pre-defined option arrays for dropdowns.
 *
 * @module lib/filters/filterOptions
 */

import type { IsPinnedFilterValue } from "./types";

/**
 * Option type for filter dropdowns
 */
export interface FilterOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Pinned filter options
 * Used by both character editor and binary editor library filters.
 */
export const IS_PINNED_OPTIONS: FilterOption<IsPinnedFilterValue>[] = [
  { value: "pinned", label: "Pinned" },
  { value: "not-pinned", label: "Not Pinned" },
];

/**
 * Common sort field type for base sort options.
 * Tools can extend this with their own sort fields.
 */
export type CommonSortField = "updatedAt" | "createdAt" | "name";

/**
 * Common sort options shared across tools.
 * Both character editor and binary editor use these base options.
 * Tools can spread these and add their own tool-specific options.
 *
 * @example
 * ```typescript
 * // In character editor
 * const SORT_OPTIONS = [
 *   ...COMMON_SORT_OPTIONS,
 *   { value: "width", label: "Width" },
 *   { value: "height", label: "Height" },
 * ];
 * ```
 */
export const COMMON_SORT_OPTIONS: FilterOption<CommonSortField>[] = [
  { value: "updatedAt", label: "Date Modified" },
  { value: "createdAt", label: "Date Created" },
  { value: "name", label: "Name" },
];

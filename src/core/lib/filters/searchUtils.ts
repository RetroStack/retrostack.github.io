/**
 * Generic Search Utilities
 *
 * Factory functions for creating search matchers that work with any item type.
 * Reduces duplication of matchesSearchQuery implementations across tools.
 *
 * @module lib/filters/searchUtils
 */

/**
 * Field getter function type
 * Returns a string, string array, or undefined from an item
 */
export type FieldGetter<T> = (item: T) => string | string[] | undefined;

/**
 * Create a search matcher function for a given set of field getters
 *
 * The matcher will check if the search query appears in any of the fields
 * specified by the field getters. Uses case-insensitive matching.
 *
 * @template T - The item type being searched
 * @param fieldGetters - Array of functions that extract searchable values from items
 * @returns A function that checks if an item matches a search query
 *
 * @example
 * ```typescript
 * // Create a search matcher for character sets
 * const matchesSearch = createSearchMatcher<SerializedCharacterSet>([
 *   (set) => set.metadata.name,
 *   (set) => set.metadata.description,
 *   (set) => set.metadata.tags,
 *   (set) => set.metadata.source,
 * ]);
 *
 * // Use the matcher
 * const results = characterSets.filter((set) =>
 *   matchesSearch(set, "commodore")
 * );
 * ```
 */
export function createSearchMatcher<T>(
  fieldGetters: FieldGetter<T>[]
): (item: T, query: string) => boolean {
  return (item: T, query: string): boolean => {
    // Empty query matches everything
    if (!query.trim()) return true;

    const lowerQuery = query.toLowerCase();

    return fieldGetters.some((getter) => {
      const value = getter(item);

      if (value === undefined) return false;

      // Handle string arrays (e.g., tags)
      if (Array.isArray(value)) {
        return value.some((v) => v.toLowerCase().includes(lowerQuery));
      }

      // Handle single strings
      return value.toLowerCase().includes(lowerQuery);
    });
  };
}

/**
 * Check if a string or array of strings contains a search term
 * Utility function for simpler cases
 *
 * @param value - The value to search in
 * @param query - The search query (already lowercased)
 * @returns true if the query is found
 */
export function matchesQuery(
  value: string | string[] | undefined,
  query: string
): boolean {
  if (value === undefined) return false;

  if (Array.isArray(value)) {
    return value.some((v) => v.toLowerCase().includes(query));
  }

  return value.toLowerCase().includes(query);
}

/**
 * Create a simple search function for a single field
 *
 * @template T - The item type
 * @param getter - Function to extract the searchable value
 * @returns A function that checks if an item matches a search query
 *
 * @example
 * ```typescript
 * const matchesName = createFieldMatcher<User>((user) => user.name);
 * const found = users.filter((user) => matchesName(user, "john"));
 * ```
 */
export function createFieldMatcher<T>(
  getter: FieldGetter<T>
): (item: T, query: string) => boolean {
  return (item: T, query: string): boolean => {
    if (!query.trim()) return true;
    return matchesQuery(getter(item), query.toLowerCase());
  };
}

/**
 * Common field getters for BaseEntityMetadata
 * Can be spread into a createSearchMatcher call
 *
 * @example
 * ```typescript
 * const matchesSearch = createSearchMatcher<MyItem>([
 *   ...createBaseMetadataFieldGetters<MyItem>((item) => item.metadata),
 *   // Add tool-specific fields...
 *   (item) => item.customField,
 * ]);
 * ```
 */
export function createBaseMetadataFieldGetters<T>(
  metadataGetter: (item: T) => {
    name?: string;
    description?: string;
    tags?: string[];
    source?: string;
    manufacturer?: string;
    system?: string;
    chip?: string;
    locale?: string;
  }
): FieldGetter<T>[] {
  return [
    (item) => metadataGetter(item).name,
    (item) => metadataGetter(item).description,
    (item) => metadataGetter(item).tags,
    (item) => metadataGetter(item).source,
  ];
}

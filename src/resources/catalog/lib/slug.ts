/**
 * Slug layer for catalog entries.
 *
 * 58 of the source catalog's ids are not URL-safe ("Intel 2102 / 2102A",
 * "2114 family (e.g., MM2114, F2114)"), so entries address by slug and keep
 * the original id as the display title.
 *
 * @module resources/catalog/lib/slug
 */

/** Slugs are lowercase alphanumerics separated by single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Derive a slug from a catalog id. Deterministic; collisions are resolved
 * by the caller (the generator appends the group when two ids collide).
 */
export function slugify(id: string): string {
  return id
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

/**
 * Find duplicate slugs in a list. Empty when the slug layer is sound.
 */
export function findSlugCollisions(slugs: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const slug of slugs) {
    if (seen.has(slug)) duplicates.add(slug);
    seen.add(slug);
  }
  return [...duplicates];
}

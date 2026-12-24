/**
 * Where a component's page in the catalogue is.
 *
 * Not in `slug.ts`: the catalogue's generator imports that, and the set of
 * slugs read here is the generator's own output.
 *
 * @module resources/catalog/lib/routes
 */
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";

/** The page of the catalogue entry with this slug. */
export function componentHref(slug: string): string {
  return `/resources/components/${slug}`;
}

/**
 * The catalogue page for a part or device known by its key ("Z80", "74LS00"),
 * or null where the catalogue has no entry for it.
 */
export function catalogHrefForKey(key: string): string | null {
  const slug = key.toLowerCase();
  return CATALOG_SLUGS.has(slug) ? componentHref(slug) : null;
}

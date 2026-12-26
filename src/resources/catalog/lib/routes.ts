/**
 * Where a component's page in the catalogue is, and where the pages that
 * come from the datasheet corpus are for the part an entry describes.
 *
 * Not in `slug.ts`: the catalogue's generator imports that, and the set of
 * slugs read here is the generator's own output.
 *
 * @module resources/catalog/lib/routes
 */
import { CATALOG_SLUGS, CORPUS_KEY_SLUGS } from "@/resources/catalog/lib/data/slugs";

/** The page of the catalogue entry with this slug. */
export function componentHref(slug: string): string {
  return `/resources/components/${slug}`;
}

/**
 * The catalogue's entries for a part or device known by its key ("Z80",
 * "74LS00", the corpus's "M2716"): the entries that say they describe that
 * part of the datasheet corpus, the one at the key's own address first; or,
 * for a key no entry names, the entry at that address. Empty where the
 * catalogue has none.
 */
export function catalogSlugsForKey(key: string): readonly string[] {
  const slug = key.toLowerCase();
  const named = CORPUS_KEY_SLUGS.get(key);
  if (!named) return CATALOG_SLUGS.has(slug) ? [slug] : [];
  return named.includes(slug) ? [slug, ...named.filter((other) => other !== slug)] : named;
}

/**
 * The catalogue page for a part or device known by its key, the first of
 * them where there are several, or null where the catalogue has no entry
 * for it.
 */
export function catalogHrefForKey(key: string): string | null {
  const [first] = catalogSlugsForKey(key);
  return first === undefined ? null : componentHref(first);
}

/** The evidence for a part of the datasheet corpus: the sheets that document it, pin by pin. */
export function datasheetsHrefForKey(corpusKey: string): string {
  return `/resources/datasheets?part=${encodeURIComponent(corpusKey)}`;
}

/** The search for what else fits the socket of a part of the datasheet corpus. */
export function finderHrefForKey(corpusKey: string): string {
  return `/tools/substitute-finder?part=${encodeURIComponent(corpusKey)}`;
}

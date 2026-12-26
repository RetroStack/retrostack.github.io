/**
 * Character ROM Editor - Further Character Set Sources
 *
 * Character sets fetched when the library loads, beside the ones bundled in
 * the build. Each source is a JSON file holding an array of ChargenSourceData
 * objects; its sets are seeded as bundled sets are, read-only, and brought up
 * to date when the file changes.
 *
 * **A source must be a file of this site's own.** The site's content policy
 * is `connect-src 'self'` (`core/lib/contentSecurityPolicy.ts`), so the browser
 * refuses a fetch to any other origin before it is sent, and the sets of such
 * a source would simply never appear. Put the file under `public/`, for
 * example `public/data/charsets/<id>.json`, and give its path from the site's
 * root as the URL: `/data/charsets/<id>.json`. That keeps the sets out of the
 * JavaScript bundle, which is what a source is for.
 *
 * The list is empty as shipped. `seedCharacterSets.external.test.ts` shows a
 * same-origin source seeding, and holds every listed URL to a path on this
 * site.
 */

export interface ExternalCharsetSource {
  /** Unique identifier for this source */
  id: string;
  /** Display name for this source */
  name: string;
  /** Where the JSON file is, as a path from this site's root: `/data/charsets/<id>.json`. Never another origin. */
  url: string;
  /** Whether this source is enabled */
  enabled: boolean;
}

/**
 * The sources to load character sets from.
 * Each file holds a JSON array of ChargenSourceData objects.
 *
 * Example JSON format:
 * [
 *   {
 *     "id": "example-charset",
 *     "name": "Example Character Set",
 *     "description": "A sample character set",
 *     "source": "Where the set comes from, as its details show it",
 *     "width": 8,
 *     "height": 8,
 *     "length": 256,
 *     "manufacturer": "Example Corp",
 *     "system": "Example System",
 *     "chip": "EX-001",
 *     "locale": "English",
 *     "bitDirection": "msb",
 *     "bitPadding": "right",
 *     "data": [[0, 1, 2, ...], ...]
 *   }
 * ]
 */
export const externalCharsetSources: ExternalCharsetSource[] = [
  // Add sources here, each a file under public/, for example:
  // {
  //   id: "community-charsets",
  //   name: "Community Character Sets",
  //   url: "/data/charsets/community.json",
  //   enabled: true,
  // },
];

/**
 * Get all enabled external sources
 */
export function getEnabledExternalSources(): ExternalCharsetSource[] {
  return externalCharsetSources.filter((source) => source.enabled);
}

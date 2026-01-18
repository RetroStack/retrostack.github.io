/**
 * Binary ROM Editor - External ROM Template Sources
 *
 * Configuration for loading ROM templates from external URLs.
 * This allows the community to host additional template catalogs
 * that can be loaded at runtime without rebuilding the application.
 *
 * External sources should serve JSON files matching the RomTemplateSourceData format.
 *
 * Example JSON format:
 * [
 *   {
 *     "id": "example-template",
 *     "name": "Example ROM Template",
 *     "description": "Description of this ROM format",
 *     "extensions": [".bin", ".rom"],
 *     "magic": { "offset": 0, "bytes": [0x4E, 0x45, 0x53] },
 *     "regions": [
 *       { "name": "Header", "type": "header", "offset": 0, "size": 16, "color": "#ff2a6d" }
 *     ],
 *     "version": 1
 *   }
 * ]
 */

/**
 * Configuration for an external ROM template source
 */
export interface ExternalTemplateSource {
  /** Unique identifier for this source */
  id: string;
  /** Display name for the source */
  name: string;
  /** URL to fetch ROM templates from */
  url: string;
  /** Whether this source is enabled */
  enabled: boolean;
}

/**
 * List of external URLs to load ROM templates from.
 * Add new sources here to enable additional template catalogs.
 *
 * To add a community-hosted template catalog:
 * 1. Host a JSON file matching the format above
 * 2. Add an entry to this array with the URL
 * 3. Set enabled: true to activate it
 */
export const externalTemplateSources: ExternalTemplateSource[] = [
  // Example (disabled):
  // {
  //   id: "community-templates",
  //   name: "Community ROM Templates",
  //   url: "https://example.com/rom-templates.json",
  //   enabled: false,
  // },
];

/**
 * Get all enabled external sources
 */
export function getEnabledExternalSources(): ExternalTemplateSource[] {
  return externalTemplateSources.filter((source) => source.enabled);
}

/**
 * Get an external source by ID
 */
export function getExternalSourceById(
  id: string
): ExternalTemplateSource | undefined {
  return externalTemplateSources.find((source) => source.id === id);
}

/**
 * Check if any external sources are configured and enabled
 */
export function hasEnabledExternalSources(): boolean {
  return externalTemplateSources.some((source) => source.enabled);
}

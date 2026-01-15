/**
 * Binary ROM Editor - Default ROM Templates
 *
 * Built-in ROM templates for common binary file formats.
 * Templates define the structure and regions within ROM files,
 * helping users understand and navigate binary data.
 */

import type { RomTemplate, MagicBytes, RegionDefinition } from "./types";
import templateData from "./data/builtinRomTemplates.json";
import {
  getEnabledExternalSources,
  type ExternalTemplateSource,
} from "./data/externalSources";

/**
 * Source ROM template data format with versioning
 */
export interface RomTemplateSourceData {
  /** Unique identifier for the template */
  id: string;
  /** Display name for the template */
  name: string;
  /** Description of the ROM format */
  description: string;
  /** File extensions this template applies to */
  extensions: string[];
  /** Magic bytes for auto-detection */
  magic?: {
    offset: number;
    bytes: number[];
  };
  /** Region definitions */
  regions: RegionDefinition[];
  /** Version number for built-in templates (used for auto-updates) */
  version: number;
}

/**
 * All built-in ROM templates loaded from JSON
 */
const builtinTemplates: RomTemplateSourceData[] =
  templateData as RomTemplateSourceData[];

/**
 * Convert source template data to RomTemplate
 */
function createTemplateFromSource(source: RomTemplateSourceData): RomTemplate {
  const magic: MagicBytes | undefined = source.magic
    ? { offset: source.magic.offset, bytes: source.magic.bytes }
    : undefined;

  return {
    id: source.id,
    name: source.name,
    description: source.description,
    extensions: source.extensions,
    magic,
    regions: source.regions,
  };
}

/**
 * Get all default ROM templates
 */
export function getDefaultRomTemplates(): RomTemplate[] {
  return builtinTemplates.map((source) => createTemplateFromSource(source));
}

/**
 * Get all built-in template IDs
 */
export function getBuiltInTemplateIds(): string[] {
  return builtinTemplates.map((source) => source.id);
}

/**
 * Get a specific built-in template by ID
 * Returns null if not found
 */
export function getBuiltInTemplateById(id: string): RomTemplate | null {
  const source = builtinTemplates.find((s) => s.id === id);
  if (!source) return null;
  return createTemplateFromSource(source);
}

/**
 * Check if a template ID is a built-in default
 */
export function isBuiltInTemplate(id: string): boolean {
  return builtinTemplates.some((source) => source.id === id);
}

/**
 * Get the current version of a built-in template
 * Returns null if the ID is not a built-in template
 */
export function getBuiltInTemplateVersion(id: string): number | null {
  const source = builtinTemplates.find((s) => s.id === id);
  return source?.version ?? null;
}

/**
 * Find templates matching a file extension
 * @param extension - File extension including the dot (e.g., ".nes")
 */
export function findTemplatesByExtension(extension: string): RomTemplate[] {
  const ext = extension.toLowerCase();
  return builtinTemplates
    .filter((source) => source.extensions.some((e) => e.toLowerCase() === ext))
    .map((source) => createTemplateFromSource(source));
}

/**
 * Find templates matching magic bytes in binary data
 * @param data - Binary data to check for magic bytes
 */
export function findTemplatesByMagic(data: Uint8Array): RomTemplate[] {
  return builtinTemplates
    .filter((source) => {
      if (!source.magic) return false;
      const { offset, bytes } = source.magic;
      if (offset + bytes.length > data.length) return false;
      return bytes.every((byte, i) => data[offset + i] === byte);
    })
    .map((source) => createTemplateFromSource(source));
}

/**
 * Auto-detect the best matching template for a file
 * Priority: magic bytes > file extension
 * @param data - Binary data
 * @param fileName - Original file name (optional)
 */
export function detectTemplate(
  data: Uint8Array,
  fileName?: string
): RomTemplate | null {
  // First, try magic bytes (most reliable)
  const magicMatches = findTemplatesByMagic(data);
  if (magicMatches.length > 0) {
    return magicMatches[0];
  }

  // Fall back to file extension
  if (fileName) {
    const ext = fileName.substring(fileName.lastIndexOf(".")).toLowerCase();
    if (ext) {
      const extMatches = findTemplatesByExtension(ext);
      if (extMatches.length > 0) {
        return extMatches[0];
      }
    }
  }

  return null;
}

// =============================================================================
// External ROM Template Loading
// =============================================================================

/**
 * Cache for fetched external ROM templates
 * Maps source URL to fetched data (or null if fetch failed)
 */
const externalTemplateCache = new Map<
  string,
  RomTemplateSourceData[] | null
>();

/**
 * Fetch ROM templates from a single external URL
 * Returns null if fetch fails (does not throw)
 */
async function fetchExternalTemplates(
  source: ExternalTemplateSource
): Promise<RomTemplateSourceData[] | null> {
  // Check cache first
  if (externalTemplateCache.has(source.url)) {
    return externalTemplateCache.get(source.url) ?? null;
  }

  try {
    const response = await fetch(source.url);
    if (!response.ok) {
      console.warn(
        `Failed to fetch external ROM templates from ${source.name}: ${response.status}`
      );
      externalTemplateCache.set(source.url, null);
      return null;
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      console.warn(
        `Invalid format from ${source.name}: expected array of ROM templates`
      );
      externalTemplateCache.set(source.url, null);
      return null;
    }

    // Validate and filter valid entries
    const validTemplates = data.filter(
      (item): item is RomTemplateSourceData => {
        return (
          typeof item === "object" &&
          item !== null &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          Array.isArray(item.extensions) &&
          Array.isArray(item.regions)
        );
      }
    );

    externalTemplateCache.set(source.url, validTemplates);
    return validTemplates;
  } catch (error) {
    console.warn(
      `Error fetching external ROM templates from ${source.name}:`,
      error
    );
    externalTemplateCache.set(source.url, null);
    return null;
  }
}

/**
 * Fetch all ROM templates from all enabled external sources
 * Returns combined array of all successfully fetched templates
 */
export async function fetchAllExternalTemplates(): Promise<RomTemplate[]> {
  const sources = getEnabledExternalSources();
  if (sources.length === 0) {
    return [];
  }

  const results = await Promise.all(sources.map(fetchExternalTemplates));

  const allTemplates: RomTemplate[] = [];
  for (const templates of results) {
    if (templates) {
      for (const source of templates) {
        allTemplates.push(createTemplateFromSource(source));
      }
    }
  }

  return allTemplates;
}

/**
 * Get all external template IDs from all enabled sources
 * Returns array of IDs from successfully fetched sources
 */
export async function getExternalTemplateIds(): Promise<string[]> {
  const sources = getEnabledExternalSources();
  if (sources.length === 0) {
    return [];
  }

  const results = await Promise.all(sources.map(fetchExternalTemplates));

  const ids: string[] = [];
  for (const templates of results) {
    if (templates) {
      for (const source of templates) {
        ids.push(source.id);
      }
    }
  }

  return ids;
}

/**
 * Get a specific external template by ID
 * Searches all enabled external sources
 * Returns null if not found
 */
export async function getExternalTemplateById(
  id: string
): Promise<RomTemplate | null> {
  const sources = getEnabledExternalSources();
  if (sources.length === 0) {
    return null;
  }

  const results = await Promise.all(sources.map(fetchExternalTemplates));

  for (const templates of results) {
    if (templates) {
      const source = templates.find((s) => s.id === id);
      if (source) {
        return createTemplateFromSource(source);
      }
    }
  }

  return null;
}

/**
 * Check if a template ID belongs to an external source
 */
export async function isExternalTemplate(id: string): Promise<boolean> {
  const externalIds = await getExternalTemplateIds();
  return externalIds.includes(id);
}

/**
 * Clear the external template cache
 * Useful for forcing a refresh from external sources
 */
export function clearExternalTemplateCache(): void {
  externalTemplateCache.clear();
}

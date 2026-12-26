/**
 * Character ROM Editor - JSON Export
 *
 * Exports character set data to JSON format.
 *
 * @module lib/character-editor/export/jsonExport
 */

import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { CHARSETS_JSON_FORMAT } from "@/tools/character-editor/lib/export/jsonFormat";
import type { JsonFormatOptions } from "./wizardTypes";

/**
 * JSON export output structure
 */
export interface JsonExportData {
  /** What the file is, for the importer and for whoever opens it. */
  format: typeof CHARSETS_JSON_FORMAT;
  version: string;
  exportedAt: string;
  characterSets: JsonCharacterSetData[];
}

/**
 * Character set data in JSON export
 */
export interface JsonCharacterSetData {
  metadata?: {
    id: string;
    name: string;
    description?: string;
    manufacturer?: string;
    system?: string;
    chip?: string;
    locale?: string;
    source?: string;
    tags?: string[];
    characterCount: number;
  };
  config?: {
    width: number;
    height: number;
    padding: string;
    bitDirection: string;
    byteOrder?: string;
  };
  characters?: {
    index: number;
    pixels: boolean[][];
  }[];
}

/**
 * Convert a CharacterSet to JSON export format
 */
function characterSetToJsonData(
  characterSet: CharacterSet,
  options: JsonFormatOptions
): JsonCharacterSetData {
  const data: JsonCharacterSetData = {};

  if (options.includeMetadata) {
    data.metadata = {
      id: characterSet.metadata.id,
      name: characterSet.metadata.name,
      description: characterSet.metadata.description,
      manufacturer: characterSet.metadata.manufacturer,
      system: characterSet.metadata.system,
      chip: characterSet.metadata.chip,
      locale: characterSet.metadata.locale,
      source: characterSet.metadata.source,
      tags: characterSet.metadata.tags,
      characterCount: characterSet.characters.length,
    };
  }

  if (options.includeConfig) {
    data.config = {
      width: characterSet.config.width,
      height: characterSet.config.height,
      padding: characterSet.config.padding,
      bitDirection: characterSet.config.bitDirection,
      byteOrder: characterSet.config.byteOrder,
    };
  }

  if (options.includePixelData) {
    data.characters = characterSet.characters.map((char, index) => ({
      index,
      pixels: char.pixels,
    }));
  }

  return data;
}

/**
 * Export single character set to JSON
 */
export function exportToJson(
  characterSet: CharacterSet,
  options: JsonFormatOptions
): string {
  const exportData: JsonExportData = {
    format: CHARSETS_JSON_FORMAT,
    version: "1.0",
    exportedAt: new Date().toISOString(),
    characterSets: [characterSetToJsonData(characterSet, options)],
  };

  return options.prettyPrint
    ? JSON.stringify(exportData, null, 2)
    : JSON.stringify(exportData);
}

/**
 * Export multiple character sets to JSON
 */
export function exportMultipleToJson(
  characterSets: CharacterSet[],
  options: JsonFormatOptions
): string {
  const exportData: JsonExportData = {
    format: CHARSETS_JSON_FORMAT,
    version: "1.0",
    exportedAt: new Date().toISOString(),
    characterSets: characterSets.map((cs) => characterSetToJsonData(cs, options)),
  };

  return options.prettyPrint
    ? JSON.stringify(exportData, null, 2)
    : JSON.stringify(exportData);
}

/**
 * Create a JSON blob for download
 */
export function createJsonBlob(jsonString: string): Blob {
  return new Blob([jsonString], { type: "application/json" });
}

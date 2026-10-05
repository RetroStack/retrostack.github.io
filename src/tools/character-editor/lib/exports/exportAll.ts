/**
 * The file Export All writes: the chosen character sets, as stored, in one
 * JSON document dated with when it was made.
 *
 * @module tools/character-editor/lib/exports/exportAll
 */

import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";

export interface ExportAllData {
  version: number;
  exportedAt: string;
  count: number;
  characterSets: SerializedCharacterSet[];
}

/** Export All's JSON for these sets, and the file name it saves it under. */
export function exportAllFile(sets: SerializedCharacterSet[], at = new Date()): { json: string; filename: string } {
  const data: ExportAllData = { version: 1, exportedAt: at.toISOString(), count: sets.length, characterSets: sets };
  return { json: JSON.stringify(data, null, 2), filename: `character-sets-export-${at.toISOString().split("T")[0]}.json` };
}

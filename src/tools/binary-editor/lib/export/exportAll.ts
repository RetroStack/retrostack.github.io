/**
 * The file Export All writes: the chosen documents, as the library stores
 * them, in one JSON document dated with when it was made.
 *
 * It names its `format`. The character editor's export of the same kind has
 * a version number and nothing else, so nothing can tell one file from the
 * other, or read either back.
 *
 * @module tools/binary-editor/lib/export/exportAll
 */

import { formatCount } from "@/core/lib/utils/formatting";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

export const EXPORT_ALL_FORMAT = "retrostack-binary-documents";

export interface ExportAllData {
  format: typeof EXPORT_ALL_FORMAT;
  version: number;
  exportedAt: string;
  count: number;
  documents: SerializedBinaryDocument[];
}

/** Export All's JSON for these documents, and the file name it saves it under. */
export function exportAllFile(documents: SerializedBinaryDocument[], at = new Date()): { json: string; filename: string } {
  const data: ExportAllData = { format: EXPORT_ALL_FORMAT, version: 1, exportedAt: at.toISOString(), count: documents.length, documents };
  return { json: JSON.stringify(data, null, 2), filename: `binary-documents-export-${at.toISOString().split("T")[0]}.json` };
}

/** What Export says once the file is saved. */
export const exportedDocumentsMessage = (count: number) => `Exported ${formatCount(count, "document")}`;

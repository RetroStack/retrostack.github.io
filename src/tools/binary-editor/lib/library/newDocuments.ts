/**
 * How the Binary ROM Editor makes a new document: from nothing on the New
 * page, from a parsed file on the Import page, and from a share link on the
 * Shared page.
 *
 * Those pages and their agent tools both build documents through here.
 *
 * @module tools/binary-editor/lib/library/newDocuments
 */

import { loadAddressesOf, type ImportResult } from "@/tools/binary-editor/lib/import/formats";
import { applyMetadataEdit, type MetadataEdit } from "@/tools/binary-editor/lib/library/documentActions";
import type { SharedBinaryData } from "@/tools/binary-editor/lib/storage/sharing";
import type { BinaryDocument, BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { newId } from "@/core/lib/id";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { bytesToAscii } from "@/tools/binary-editor/lib/utils/formatting";

/** The largest file the New page will make. Five megabytes of zeroes is plenty. */
export const MAX_NEW_FILE_SIZE = 5_242_880;

export const FILL_PATTERNS = ["zero", "ff", "aa", "55", "random"] as const;
export type FillPattern = (typeof FILL_PATTERNS)[number];

const FILL_BYTES: Record<Exclude<FillPattern, "random">, number> = { zero: 0x00, ff: 0xff, aa: 0xaa, "55": 0x55 };

/** What is wrong with a size typed into the New page's field, or null when it is a size the page makes. */
export function fileSizeProblem(raw: string): string | null {
  const text = raw.trim();
  if (text === "") return "Enter a size.";
  // All of it has to be the number: parseInt reads "12abc" as 12, and "1e3" as 1.
  if (!/^-?[0-9]+$/.test(text)) return "Size must be a whole number of bytes.";
  const value = parseInt(text, 10);
  if (value < 1) return "Size must be at least 1 byte.";
  if (value > MAX_NEW_FILE_SIZE) return `Size must be at most ${MAX_NEW_FILE_SIZE.toLocaleString("en-US")} bytes (${formatFileSize(MAX_NEW_FILE_SIZE)}).`;
  return null;
}

/** A new document's bytes, filled with the pattern. */
export function filledBytes(size: number, pattern: FillPattern): Uint8Array {
  const data = new Uint8Array(size);
  if (pattern === "random") crypto.getRandomValues(data);
  else data.fill(FILL_BYTES[pattern]);
  return data;
}

/** The documents the New page offers to copy from: any but a character ROM, matched by name or description. */
export function copySources(
  documents: readonly SerializedBinaryDocument[],
  isCharacterRom: (doc: SerializedBinaryDocument) => boolean,
  query: string,
): SerializedBinaryDocument[] {
  const copyable = documents.filter((doc) => !isCharacterRom(doc));
  if (!query.trim()) return copyable;
  const lower = query.toLowerCase();
  return copyable.filter((doc) => doc.metadata.name.toLowerCase().includes(lower) || (doc.metadata.description?.toLowerCase().includes(lower) ?? false));
}

function newDocument(data: Uint8Array, metadata: Omit<BinaryDocumentMetadata, "id" | "fileSize" | "createdAt" | "updatedAt">): BinaryDocument {
  const id = newId();
  const now = Date.now();
  return {
    id,
    name: metadata.name,
    data,
    metadata: { ...metadata, id, fileSize: data.length, createdAt: now, updatedAt: now },
    regions: [],
    bookmarks: [],
  };
}

/** The document the New page creates, its details trimmed as Edit Metadata saves them. */
export function createdDocument(details: Omit<MetadataEdit, "isPinned">, data: Uint8Array): BinaryDocument {
  const draft = newDocument(data, { name: "", fileName: "", origin: "created" });
  const metadata = applyMetadataEdit(draft.metadata, details);
  delete metadata.isPinned;
  return { ...draft, name: metadata.name, metadata: { ...metadata, updatedAt: draft.metadata.updatedAt } };
}

/** The name the Import page suggests for a parsed file. */
export const importedName = (result: ImportResult) => result.name || result.fileName?.replace(/\.[^.]+$/, "") || "Imported";

/** The document the Import page saves from a parsed file, tagged with a text format it came from. */
export function importedDocument(result: ImportResult, name: string): BinaryDocument {
  const docName = name.trim() || importedName(result);
  return newDocument(result.data, {
    name: docName,
    fileName: result.fileName || `${docName}.bin`,
    origin: "uploaded",
    source: "yourself",
    description:
      result.startAddress !== undefined ? `Imported from ${result.format} (address: 0x${result.startAddress.toString(16)})` : `Imported from ${result.format}`,
    tags: result.format !== "binary" ? [`imported-${result.format}`] : undefined,
    ...loadAddressesOf(result),
  });
}

/** The document the Shared page saves from a share link. */
export function sharedDocument(shared: SharedBinaryData): BinaryDocument {
  return newDocument(shared.data, {
    name: shared.name,
    fileName: `${shared.name}.bin`,
    origin: "uploaded",
    description: shared.description || "Imported from share link",
  });
}

/** The checksum the Shared page shows: a 32-bit rolling sum, as eight hex digits. */
export function sharedChecksum(data: Uint8Array): string {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    crc = ((crc << 5) - crc + data[i]) | 0;
  }
  // `>>> 0` makes it unsigned; masking with `& 0xffffffff` would put it back through ToInt32 and a high bit would print "-".
  return (crc >>> 0).toString(16).padStart(8, "0").toUpperCase();
}

export interface HexDumpLine {
  offset: number;
  hex: string;
  ascii: string;
}

/** The Shared page's hex preview: offset, hex and ASCII per line, for the first lines of the data. */
export function hexDumpLines(data: Uint8Array, bytesPerLine = 16, maxLines = 32): { lines: HexDumpLine[]; moreBytes: number } {
  const shown = Math.min(data.length, maxLines * bytesPerLine);
  const lines: HexDumpLine[] = [];
  for (let offset = 0; offset < shown; offset += bytesPerLine) {
    const bytes = data.slice(offset, Math.min(offset + bytesPerLine, shown));
    lines.push({
      offset,
      hex: Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join(" ").padEnd(bytesPerLine * 3 - 1, " "),
      ascii: bytesToAscii(bytes),
    });
  }
  return { lines, moreBytes: data.length - shown };
}

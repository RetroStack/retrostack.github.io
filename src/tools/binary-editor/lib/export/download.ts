/**
 * Binary Editor - downloads of a document's bytes as they are
 *
 * The whole file, and a run of bytes cut from it. An export in another format
 * (Intel HEX, S-record, a C array) is `exportSettings.ts`'s `exportDocument`.
 *
 * @module tools/binary-editor/lib/export/download
 */
import { downloadBytes } from "@/core/lib/downloadFile";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";

/** Download a document under its file name, or under its name when it has none. */
export function downloadDocument(doc: BinaryDocument): void {
  downloadBytes(doc.data, doc.metadata.fileName || doc.name);
}

/** The file name for the bytes from `start` to `end` of a document: its name, and where they are from. */
export function selectionFileName(doc: BinaryDocument, start: number, end: number): string {
  const base = (doc.metadata.fileName || doc.name).replace(/\.[^./]+$/, "");
  const at = (offset: number) => offset.toString(16).toUpperCase().padStart(4, "0");
  return `${base}-${at(start)}-${at(end)}.bin`;
}

/** Download bytes cut from a document. */
export function downloadSelection(bytes: Uint8Array, filename: string = "selection.bin"): void {
  downloadBytes(bytes, filename);
}

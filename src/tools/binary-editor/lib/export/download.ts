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

/** Download bytes cut from a document. */
export function downloadSelection(bytes: Uint8Array, filename: string = "selection.bin"): void {
  downloadBytes(bytes, filename);
}

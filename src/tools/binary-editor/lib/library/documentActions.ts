/**
 * What the Binary ROM Editor's library does with a document, apart from the
 * page that offers it: where a document opens, how it is duplicated, how an
 * edit to its details is applied, and how a file is handed to the editor.
 *
 * The library page and its agent tools both act through here.
 *
 * @module tools/binary-editor/lib/library/documentActions
 */

import { classifyStorageError } from "@/core/lib/storage/storageErrors";
import { setPendingFile } from "@/core/lib/rom/handoff";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { bytesToBase64 } from "@/tools/binary-editor/lib/utils/conversion";

export const BINARY_EDITOR_PATH = "/tools/binary-rom-editor";

type LibraryLookup = Pick<UseBinaryLibraryResult, "isCharacterRom" | "getCharacterSetId">;

/** Where Edit opens a document: a character ROM by its character set, anything else by its id. */
export function editorHref(library: LibraryLookup, doc: SerializedBinaryDocument): string {
  const charSetId = library.isCharacterRom(doc) ? library.getCharacterSetId(doc) : null;
  return charSetId ? `${BINARY_EDITOR_PATH}/edit?charSetId=${charSetId}` : `${BINARY_EDITOR_PATH}/edit?id=${doc.metadata.id}`;
}

/** Where Open in Character Editor opens a character ROM; null for any other document. */
export function characterEditorHref(library: LibraryLookup, doc: SerializedBinaryDocument): string | null {
  const charSetId = library.isCharacterRom(doc) ? library.getCharacterSetId(doc) : null;
  return charSetId ? `/tools/character-rom-editor/edit?id=${charSetId}` : null;
}

/** Where Export opens a document. */
export const exportHref = (id: string) => `${BINARY_EDITOR_PATH}/export?id=${id}`;

/**
 * Copies a document, or a character ROM, as a new binary document named "<name> (Copy)" unless
 * named otherwise. saveAs mints the fresh identity and resets provenance. Null when the document
 * is gone.
 */
export async function duplicateDocument(library: Pick<UseBinaryLibraryResult, "getById" | "loadCharacterRom" | "saveAs">, id: string, name?: string): Promise<string | null> {
  // Character ROMs are listed under "char-<character set id>".
  const doc = id.startsWith("char-") ? await library.loadCharacterRom(id.replace("char-", "")) : await library.getById(id);
  return doc ? library.saveAs(doc, name ?? `${doc.name} (Copy)`) : null;
}

/** The details Edit Metadata lets the user change. */
export interface MetadataEdit {
  name: string;
  description?: string;
  manufacturer?: string;
  system?: string;
  chip?: string;
  locale?: string;
  source?: string;
  tags?: string[];
  isPinned?: boolean;
}

/** A document's details after an edit, as Edit Metadata saves them: trimmed, blanks dropped, the source defaulting to "yourself". */
export function applyMetadataEdit(metadata: BinaryDocumentMetadata, edit: MetadataEdit): BinaryDocumentMetadata {
  const text = (value: string | undefined) => value?.trim() || undefined;
  return {
    ...metadata,
    name: edit.name.trim(),
    description: text(edit.description),
    manufacturer: text(edit.manufacturer),
    system: text(edit.system),
    chip: text(edit.chip),
    locale: text(edit.locale),
    source: text(edit.source) ?? "yourself",
    tags: edit.tags && edit.tags.length > 0 ? edit.tags : undefined,
    isPinned: edit.isPinned ?? metadata.isPinned ?? false,
    updatedAt: Date.now(),
  };
}

/**
 * Hands a file to the editor page, which opens it on arrival. Throws the browser's quota error for a file too large to pass.
 *
 * bytesToBase64 builds the string a byte at a time: spreading every byte into String.fromCharCode
 * exceeds the engine's argument limit above about 120k bytes, so a 128 KiB ROM failed to open.
 */
export function handOffFile(bytes: Uint8Array, fileName: string): void {
  setPendingFile(bytesToBase64(bytes), fileName);
}

/** Whether a hand-off failed because the browser's session storage is full. */
export const isQuotaError = (error: unknown) => classifyStorageError(error) === "quota";

/** What the Import page says when the library did not take the document: the reason, and for a full store what helps. */
export function saveFailureMessage(error: unknown): string {
  const kind = classifyStorageError(error);
  const reason =
    kind === "quota"
      ? "the browser's storage is full. Delete documents you no longer need, then try again."
      : kind === "unavailable"
        ? "the browser's storage is unavailable (private mode, or site data is blocked)."
        : error instanceof Error && error.message
          ? error.message
          : "it could not be saved.";
  return `Could not add it to the library: ${reason}`;
}

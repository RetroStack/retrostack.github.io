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
import { setPendingFile, type RomLoadAddresses } from "@/core/lib/rom/handoff";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { BinaryDocument, BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { getLinkedCharacterSetId, isCharacterRomDocument } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { documentFromOpenedFile } from "@/tools/binary-editor/lib/analysis/templates";
import { bytesToBase64 } from "@/tools/binary-editor/lib/utils/conversion";
import { readFileArgument, type AgentFile, type FileArgument } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { MAX_FILE_SIZE, SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";
import { fileTooLargeMessage } from "@/core/lib/utils/formatting";

export const BINARY_EDITOR_PATH = "/tools/binary-rom-editor";
/** The compare view: two files side by side, with what differs. */
export const COMPARE_PATH = `${BINARY_EDITOR_PATH}/compare`;

/**
 * Where a document opens in the editor. The id is written as one value of the
 * address, here and below: it is read from an address, and one with an & in
 * it went back in as two parameters.
 */
export const editHref = (id: string) => `${BINARY_EDITOR_PATH}/edit?id=${encodeURIComponent(id)}`;

type LibraryLookup = Pick<UseBinaryLibraryResult, "isCharacterRom" | "getCharacterSetId">;

/** Where Edit opens a document: a character ROM by its character set, anything else by its id. */
export function editorHref(library: LibraryLookup, doc: SerializedBinaryDocument): string {
  const charSetId = library.isCharacterRom(doc) ? library.getCharacterSetId(doc) : null;
  return charSetId ? `${BINARY_EDITOR_PATH}/edit?charSetId=${encodeURIComponent(charSetId)}` : editHref(doc.metadata.id);
}

/** Where Open in Character Editor opens a character ROM; null for any other document. */
export function characterEditorHref(library: LibraryLookup, doc: SerializedBinaryDocument): string | null {
  const charSetId = library.isCharacterRom(doc) ? library.getCharacterSetId(doc) : null;
  return charSetId ? `/tools/character-rom-editor/edit?id=${encodeURIComponent(charSetId)}` : null;
}

/** Where Export opens a document. */
export const exportHref = (id: string) => `${BINARY_EDITOR_PATH}/export?id=${encodeURIComponent(id)}`;

/**
 * The id ROM Export reads a document by, which is its file's. A character set
 * seen as a ROM goes by the set's own id, and is there the character set it is.
 */
export const romExportId = (doc: BinaryDocument): string => (isCharacterRomDocument(doc) ? (getLinkedCharacterSetId(doc) as string) : doc.id);

/** ROM Export with one document as its ROM, laid out as the bytes it holds, and its way back leading to this editor. */
export const romExportHref = (id: string) => `/tools/rom-export?ids=${encodeURIComponent(id)}&source=binary-rom-editor`;

/** Why ROM Export cannot take a document: it reads Files, and a browser with no database keeps documents elsewhere. */
export const ROM_EXPORT_NEEDS_FILE = "ROM Export reads a document from Files, and this browser keeps documents in localStorage.";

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

/** A document's details with a partial edit laid over them, as Edit Metadata would save the result. */
export function mergeDetails(metadata: BinaryDocumentMetadata, details: Partial<Omit<MetadataEdit, "isPinned">>, pinned?: boolean): BinaryDocumentMetadata {
  return applyMetadataEdit(metadata, {
    name: details.name ?? metadata.name,
    description: details.description ?? metadata.description,
    manufacturer: details.manufacturer ?? metadata.manufacturer,
    system: details.system ?? metadata.system,
    chip: details.chip ?? metadata.chip,
    locale: details.locale ?? metadata.locale,
    source: details.source ?? metadata.source,
    tags: details.tags ?? metadata.tags,
    isPinned: pinned ?? metadata.isPinned,
  });
}

/** A file an agent gives, as bytes: refused when it is larger than the editor opens. */
export async function readRomArgument(file: FileArgument): Promise<AgentFile> {
  const read = await readFileArgument(file);
  if (read.bytes.length > MAX_FILE_SIZE) throw new AgentToolError("invalid-input", fileTooLargeMessage(MAX_FILE_SIZE));
  return read;
}

/**
 * Hands a file to the editor page, which opens it on arrival. Throws the browser's quota error for a file too large to pass.
 *
 * bytesToBase64 builds the string a byte at a time: spreading every byte into String.fromCharCode
 * exceeds the engine's argument limit above about 120k bytes, so a 128 KiB ROM failed to open.
 */
export function handOffFile(bytes: Uint8Array, fileName: string, addresses?: RomLoadAddresses): void {
  setPendingFile(bytesToBase64(bytes), fileName, addresses);
}

/** The library refused a file `openFileInEditor` gave it; `cause` is its reason. */
export class LibrarySaveError extends Error {
  constructor(cause: unknown) {
    super("The library did not take the file.", { cause });
    this.name = "LibrarySaveError";
  }
}

/**
 * Send a file to the editor, and say where to go.
 *
 * A file that fits is staged in the session, and opens as a file the library
 * does not hold yet. One over the session's limit, or that the session has no
 * room left for, is saved to the library first, as an import is, and opens
 * from there: the page says 16 MB, and the session holds about 5 MB of
 * everything.
 */
export async function openFileInEditor(
  bytes: Uint8Array,
  fileName: string,
  addresses: RomLoadAddresses | undefined,
  save: (doc: BinaryDocument) => Promise<void>,
): Promise<{ href: string; id?: string }> {
  if (bytes.length <= SESSION_TRANSFER_LIMIT) {
    try {
      handOffFile(bytes, fileName, addresses);
      return { href: `${BINARY_EDITOR_PATH}/edit` };
    } catch (error) {
      if (!isQuotaError(error)) throw error;
    }
  }
  const doc = documentFromOpenedFile({ name: fileName } as File, bytes, addresses);
  try {
    await save(doc);
  } catch (error) {
    throw new LibrarySaveError(error);
  }
  return { href: editHref(doc.id), id: doc.id };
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

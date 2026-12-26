/**
 * A binary document as a file
 *
 * The payload is the document's bytes and nothing else, so the file downloads
 * from Files as the ROM it is and any tool can read it. The rest is the file
 * system's:
 *
 * | Document               | File                                           |
 * |------------------------|------------------------------------------------|
 * | `id`                   | the node's id (`VfsWriteOptions.id`)           |
 * | `data`                 | the payload                                    |
 * | `name`                 | meta, with the file name it was saved under    |
 * | `fileSize`, `updatedAt`| the node's own                                 |
 * | `isPinned`, `tags`     | the node's user-owned fields                   |
 * | `isBuiltIn`            | `readOnly`                                     |
 * | every other detail     | meta, read when a document is opened or listed |
 * | regions, bookmarks     | meta                                           |
 *
 * The name is kept beside the file name because the two are not the same: a
 * document's name is free text, and two documents may share one. A file that
 * is renamed in Files no longer has the name it was saved under, and then the
 * file's name is the document's.
 *
 * Pure, so the mapping can be read and tested without a file system.
 *
 * @module tools/binary-editor/lib/storage/vfsMapping
 */

import { bytesToBase64 } from "@/core/lib/encoding/base64";
import { getFileType, resolveExtension } from "@/core/vfs/lib/fileTypes";
import { matchExtension, stripExtension, toValidName } from "@/core/vfs/lib/path";
import type { VfsMeta, VfsNode, VfsPayload } from "@/core/vfs/lib/types";
import { BINARY_DOCUMENT_TYPE_ID } from "@/tools/binary-editor/lib/storage/keys";
import type {
  BinaryDocument,
  BinaryDocumentMetadata,
  Bookmark,
  Region,
  SerializedBinaryDocument,
} from "@/tools/binary-editor/lib/types";

/** What the node itself holds, and so is not written into meta a second time. */
const NODE_OWNED = ["id", "name", "fileSize", "updatedAt", "isPinned", "tags", "isBuiltIn", "notes"] as const satisfies readonly (keyof BinaryDocumentMetadata)[];
type NodeOwned = (typeof NODE_OWNED)[number];

/** What meta holds beside the document's details. */
const MAPPING_OWNED = ["name", "savedAs", "regions", "bookmarks"] as const satisfies readonly (keyof BinaryDocumentMeta)[];

function without<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Omit<T, K> {
  const copy = { ...source };
  for (const key of keys) delete copy[key];
  return copy;
}

/** The half of a document that is not its bytes, as the file's meta holds it. */
export interface BinaryDocumentMeta extends Partial<Omit<BinaryDocumentMetadata, NodeOwned>> {
  /** The document's name, as it was typed. */
  name?: string;
  /** The file name that name was saved under. Another name on the file means it was renamed in Files. */
  savedAs?: string;
  regions?: Region[];
  bookmarks?: Bookmark[];
}

const BINARY_ROM = getFileType(BINARY_DOCUMENT_TYPE_ID)!;

/**
 * The file name a document is saved under: its name, made into one a file can
 * have, with the extension the original file had where a Binary ROM may have
 * it, and `.bin` otherwise.
 */
export function fileNameFor(doc: Pick<BinaryDocument, "name" | "metadata">): string {
  const extension = matchExtension(doc.metadata.fileName ?? "", BINARY_ROM.extensions) || BINARY_ROM.primaryExtension;
  return `${toValidName(doc.name, "Untitled")}.${extension}`;
}

/** The document's name: the one it was saved with, unless its file has been renamed since. */
export function nameOf(node: VfsNode, meta: BinaryDocumentMeta): string {
  if (meta.name !== undefined && meta.savedAs === node.name) return meta.name;
  return stripExtension(node.name, resolveExtension(node.name));
}

export function payloadFor(doc: BinaryDocument): VfsPayload {
  // Copied: what is stored owns its bytes, and the editor goes on changing these.
  return { encoding: "bytes", data: new Uint8Array(doc.data) };
}

/** A document's meta, for a file of the name `savedAs`. */
export function metaFor(doc: BinaryDocument, savedAs: string): Record<string, unknown> {
  const meta: BinaryDocumentMeta = { ...without(doc.metadata, NODE_OWNED), name: doc.name, savedAs, regions: doc.regions, bookmarks: doc.bookmarks };
  // Through JSON, as it is stored: no `undefined` field survives to say something was set.
  return JSON.parse(JSON.stringify(meta)) as Record<string, unknown>;
}

/** The details of the document a file holds. A file the editor never saved has only what the file says. */
export function toMetadata(node: VfsNode, meta: VfsMeta): BinaryDocumentMetadata {
  return {
    fileName: node.name,
    origin: "uploaded",
    createdAt: node.createdAt,
    ...without(meta.meta as BinaryDocumentMeta, MAPPING_OWNED),
    id: node.id,
    name: nameOf(node, meta.meta as BinaryDocumentMeta),
    fileSize: node.size,
    updatedAt: node.updatedAt,
    ...(node.isPinned && { isPinned: true }),
    ...(node.tags.length > 0 && { tags: [...node.tags] }),
    ...(node.readOnly && { isBuiltIn: true }),
  };
}

export function toDocument(node: VfsNode, meta: VfsMeta, bytes: Uint8Array): BinaryDocument {
  const metadata = toMetadata(node, meta);
  const stored = meta.meta as BinaryDocumentMeta;
  return { id: node.id, name: metadata.name, data: bytes, metadata, regions: stored.regions ?? [], bookmarks: stored.bookmarks ?? [] };
}

export function toSerializedDocument(node: VfsNode, meta: VfsMeta, bytes: Uint8Array): SerializedBinaryDocument {
  const stored = meta.meta as BinaryDocumentMeta;
  return { metadata: toMetadata(node, meta), binaryData: bytesToBase64(bytes), regions: stored.regions ?? [], bookmarks: stored.bookmarks ?? [] };
}

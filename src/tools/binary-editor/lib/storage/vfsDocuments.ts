/**
 * Binary Editor - documents in the file store
 *
 * A document is a file of type Binary ROM. It is written under the document's
 * own id, so whatever names the id (a link, a snapshot, an unsaved session,
 * the recent list) finds the file. A new document goes into the Binary ROMs
 * folder; one that is saved again goes back to wherever its file is now, under
 * whatever type that file has, so a machine ROM opened from Files is saved as
 * the machine ROM it is.
 *
 * The library is every Binary ROM in the file store, whichever folder it is in.
 *
 * @module tools/binary-editor/lib/storage/vfsDocuments
 */

import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { resolveExtension } from "@/core/vfs/lib/fileTypes";
import { freeFileName, joinPath, parentOf } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import {
  BINARY_DOCUMENTS_FOLDER,
  BINARY_DOCUMENT_TOOL_ID,
  BINARY_DOCUMENT_TYPE_ID,
} from "@/tools/binary-editor/lib/storage/keys";
import {
  fileNameFor,
  metaFor,
  nameOf,
  payloadFor,
  toDocument,
  toMetadata,
  toSerializedDocument,
  type BinaryDocumentMeta,
} from "@/tools/binary-editor/lib/storage/vfsMapping";
import type { BinaryDocument, BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

/** A document as the plain listing gives it. */
export interface DocumentStorageResult {
  id: string;
  name: string;
  size: number;
  /** Epoch milliseconds */
  updatedAt: number;
}

export type VfsDocumentStore = ReturnType<typeof createVfsDocumentStore>;

const NO_META = { meta: {}, notes: [] };

export function createVfsDocumentStore(fs: FileSystem) {
  /** Every Binary ROM, wherever it is. */
  const nodes = (): readonly VfsNode[] => fs.search({ typeIds: [BINARY_DOCUMENT_TYPE_ID] }).nodes;

  /** A name in `folder` that no file but `id`'s own holds. */
  const freeName = (folder: string, wanted: string, id: string): string =>
    freeFileName(wanted, resolveExtension(wanted), (candidate) => {
      const holder = fs.stat(joinPath(folder, candidate));
      return holder !== null && holder.id !== id;
    });

  /** The pin and the tags, which a write neither sets on a new file nor changes on one that is there. */
  async function applyUserFields(node: VfsNode, { isPinned = false, tags = [] }: BinaryDocumentMetadata): Promise<void> {
    const sameTags = tags.length === node.tags.length && tags.every((tag, index) => tag === node.tags[index]);
    if (isPinned === node.isPinned && sameTags) return;
    await fs.setUserMeta(node.path, { isPinned, tags });
  }

  return {
    async save(doc: BinaryDocument): Promise<void> {
      const existing = fs.statById(doc.id);
      const wanted = fileNameFor(doc);

      if (existing?.kind === "file") {
        // Renamed in the editor or the library: the file follows. Otherwise its name is left as it is.
        const { meta } = await fs.readMeta(existing.id);
        const sameName = nameOf(existing, meta as BinaryDocumentMeta) === doc.name;
        const name = sameName ? existing.name : freeName(parentOf(existing.path) ?? "/", wanted, existing.id);
        const at = name === existing.name ? existing : await fs.rename(existing.path, name);
        const written = await fs.writeFile(at.path, payloadFor(doc), { toolId: BINARY_DOCUMENT_TOOL_ID, meta: metaFor(doc, name) });
        await applyUserFields(written, doc.metadata);
        return;
      }

      const name = freeName(BINARY_DOCUMENTS_FOLDER, wanted, doc.id);
      const written = await fs.writeFile(joinPath(BINARY_DOCUMENTS_FOLDER, name), payloadFor(doc), {
        id: doc.id,
        createOnly: true,
        createParents: true,
        typeId: BINARY_DOCUMENT_TYPE_ID,
        toolId: BINARY_DOCUMENT_TOOL_ID,
        meta: metaFor(doc, name),
      });
      await applyUserFields(written, doc.metadata);
    },

    /** The document a file holds, or null: for an id no file has, a folder, and a file that does not hold bytes. */
    async load(id: string): Promise<BinaryDocument | null> {
      if (fs.statById(id)?.kind !== "file") return null;
      const file = await fs.readFileById(id);
      if (file.payload.encoding !== "bytes") return null;
      return toDocument(file.node, file.meta, file.payload.data);
    },

    async remove(id: string): Promise<void> {
      const node = fs.statById(id);
      if (node) await fs.remove(node.path);
    },

    /** Pin or unpin. False for an id no file has. */
    async togglePinned(id: string): Promise<boolean> {
      const node = fs.statById(id);
      if (!node) return false;
      await fs.setUserMeta(node.path, { isPinned: !node.isPinned });
      return true;
    },

    /** The plain listing, the latest change first. A pin does not move a document up it. */
    async list(): Promise<DocumentStorageResult[]> {
      const found = nodes();
      const metas = await fs.readMetaMany(found.map((node) => node.id));
      return found
        .map((node) => ({
          id: node.id,
          name: nameOf(node, (metas.get(node.id) ?? NO_META).meta as BinaryDocumentMeta),
          size: node.size,
          updatedAt: node.updatedAt,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    },

    /** Every document's details, without its bytes. */
    async allMetadata(): Promise<BinaryDocumentMetadata[]> {
      const found = nodes();
      const metas = await fs.readMetaMany(found.map((node) => node.id));
      return found.map((node) => toMetadata(node, metas.get(node.id) ?? NO_META));
    },

    /** Every document whole, its bytes as base64: one read for all of them. */
    async allSerialized(): Promise<SerializedBinaryDocument[]> {
      const files = await fs.readFilesMany(nodes().map((node) => node.id));
      return [...files.values()]
        .filter((file) => file.payload.encoding === "bytes")
        .map((file) => toSerializedDocument(file.node, file.meta, file.payload.data as Uint8Array));
    },
  };
}

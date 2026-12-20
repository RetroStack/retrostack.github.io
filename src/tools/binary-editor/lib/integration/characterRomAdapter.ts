/**
 * Binary Editor - Character ROM Adapter
 *
 * Provides integration between the Binary Editor and Character Editor libraries.
 * Enables viewing and editing character ROMs in the binary editor with
 * bidirectional sync back to the character library.
 *
 * Features:
 * - Query character sets from character editor storage
 * - Convert character sets to binary document format
 * - Convert binary edits back to character set format
 * - Track linked documents for sync
 *
 * @module lib/binary-editor/integration/characterRomAdapter
 */

import type { SerializedCharacterSet, CharacterSetConfig } from "@/core/lib/rom/types";
import { bytesPerCharacter } from "@/core/lib/rom/types";
import {
  base64ToBinary,
  binaryToBase64,
  parseCharacterRom,
  serializeCharacterRom,
} from "@/core/lib/rom/codec";
import type { BinaryDocument, SerializedBinaryDocument, BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";

/**
 * Interface for character storage (for dependency injection)
 */
export interface ICharacterStorageAdapter {
  getAll(): Promise<SerializedCharacterSet[]>;
  getById(id: string): Promise<SerializedCharacterSet | null>;
  save(characterSet: SerializedCharacterSet): Promise<string>;
}

/**
 * Convert a character set to a serialized binary document
 * for display in the binary editor library.
 *
 * @param characterSet - The character set to convert
 * @returns SerializedBinaryDocument compatible with binary editor
 */
export function characterSetToBinaryDocument(characterSet: SerializedCharacterSet): SerializedBinaryDocument {
  const binaryData = base64ToBinary(characterSet.binaryData);
  const fileSize = binaryData.length;

  // Calculate character count
  const charSize = bytesPerCharacter(characterSet.config);
  const charCount = Math.floor(fileSize / charSize);

  // Create filename based on character set config
  const configStr = `${characterSet.config.width}x${characterSet.config.height}`;
  const fileName = `${characterSet.metadata.name}_${configStr}.bin`;

  const metadata: BinaryDocumentMetadata = {
    id: `char-${characterSet.metadata.id}`, // Prefix to avoid ID collisions
    name: characterSet.metadata.name,
    fileName,
    fileSize,
    createdAt: characterSet.metadata.createdAt,
    updatedAt: characterSet.metadata.updatedAt,
    origin: "character-editor",
    characterEditorId: characterSet.metadata.id,
    linkedCharacterSetId: characterSet.metadata.id,
    description: characterSet.metadata.description || `${charCount} characters (${configStr})`,
    isPinned: characterSet.metadata.isPinned,
    tags: [configStr], // Only dimension tag, no "character-rom"
    isBuiltIn: characterSet.metadata.isBuiltIn,
  };

  return {
    metadata,
    binaryData: characterSet.binaryData, // Already Base64
    regions: [
      {
        id: crypto.randomUUID(),
        name: "Character Data",
        start: 0,
        end: fileSize - 1,
        type: "character-rom",
        color: "#00f5ff", // retro-cyan
        description: `${charCount} characters at ${configStr}`,
        characterConfig: {
          width: characterSet.config.width,
          height: characterSet.config.height,
          characterCount: charCount,
          bitDirection: characterSet.config.bitDirection,
          padding: characterSet.config.padding,
        },
      },
    ],
    bookmarks: [],
  };
}

/**
 * Convert a binary document back to character set format
 * for syncing edits back to the character library.
 *
 * @param binaryDoc - The binary document with edits
 * @param originalCharacterSet - The original character set metadata and config
 * @returns Updated SerializedCharacterSet
 */
export function binaryDocumentToCharacterSet(
  binaryDoc: BinaryDocument,
  originalCharacterSet: SerializedCharacterSet,
): SerializedCharacterSet {
  // Convert binary data to characters using the original config
  const characters = parseCharacterRom(binaryDoc.data, originalCharacterSet.config);

  // Serialize back to the character ROM format
  const binaryData = serializeCharacterRom(characters, originalCharacterSet.config);

  return {
    ...originalCharacterSet,
    binaryData: binaryToBase64(binaryData),
    metadata: {
      ...originalCharacterSet.metadata,
      updatedAt: Date.now(),
    },
  };
}

/**
 * Create a BinaryDocument from a character set for editing
 *
 * @param characterSet - The character set to convert
 * @returns BinaryDocument ready for editing
 */
export function characterSetToBinaryDocumentFull(characterSet: SerializedCharacterSet): BinaryDocument {
  const serialized = characterSetToBinaryDocument(characterSet);
  const binaryData = base64ToBinary(characterSet.binaryData);

  return {
    id: serialized.metadata.id,
    name: serialized.metadata.name,
    data: binaryData,
    metadata: serialized.metadata,
    regions: serialized.regions,
    bookmarks: serialized.bookmarks,
  };
}

/**
 * Extract the original character set ID from a binary document
 * that was created from a character set.
 *
 * @param doc - The binary document or metadata
 * @returns The linked character set ID, or null if not linked
 */
export function getLinkedCharacterSetId(
  doc: BinaryDocument | SerializedBinaryDocument | BinaryDocumentMetadata,
): string | null {
  const metadata = "metadata" in doc ? doc.metadata : doc;
  return metadata.linkedCharacterSetId || metadata.characterEditorId || null;
}

/**
 * Check if a binary document is linked to a character set
 *
 * @param doc - The binary document or metadata
 * @returns True if linked to a character set
 */
export function isLinkedToCharacterSet(
  doc: BinaryDocument | SerializedBinaryDocument | BinaryDocumentMetadata,
): boolean {
  return getLinkedCharacterSetId(doc) !== null;
}

/**
 * Get the character configuration from a binary document
 * that was created from a character set.
 *
 * @param doc - The binary document
 * @returns CharacterSetConfig or null if not a character ROM
 */
export function getCharacterConfigFromDocument(
  doc: BinaryDocument | SerializedBinaryDocument,
): CharacterSetConfig | null {
  const charRomRegion = doc.regions.find((r) => r.type === "character-rom");
  if (!charRomRegion?.characterConfig) return null;

  const config = charRomRegion.characterConfig;
  return {
    width: config.width,
    height: config.height,
    bitDirection: config.bitDirection,
    padding: config.padding || "left",
    byteOrder: "big", // Default for character ROMs
  };
}

/**
 * Why a ROM's bytes could not be written into its character set. The message
 * is for the user, and says how to keep the edits.
 */
export class CharacterRomSyncError extends Error {
  constructor(
    public readonly reason: "built-in" | "size-changed" | "missing",
    message: string,
  ) {
    super(message);
    this.name = "CharacterRomSyncError";
  }
}

const KEEP_WITH_SAVE_AS = "Use Save As to keep your edits as a new document.";

/**
 * Whether a document is a character set seen as a ROM: the one the adapter
 * makes, `char-<set id>`. A copy made with Save As has another id and no
 * link, and is an ordinary document.
 */
export function isCharacterRomDocument(doc: BinaryDocument | SerializedBinaryDocument): boolean {
  const setId = getLinkedCharacterSetId(doc);
  return setId !== null && doc.metadata.id === `char-${setId}`;
}

/**
 * Adapter class for querying and syncing character sets
 */
export class CharacterRomAdapter {
  private storage: ICharacterStorageAdapter;

  constructor(storage: ICharacterStorageAdapter) {
    this.storage = storage;
  }

  /**
   * Get all character sets as binary documents
   */
  async getAllAsSerializedBinaryDocuments(): Promise<SerializedBinaryDocument[]> {
    const characterSets = await this.storage.getAll();
    return characterSets.map(characterSetToBinaryDocument);
  }

  /**
   * Get a single character set as a binary document
   */
  async getAsSerializedBinaryDocument(characterSetId: string): Promise<SerializedBinaryDocument | null> {
    const characterSet = await this.storage.getById(characterSetId);
    if (!characterSet) return null;
    return characterSetToBinaryDocument(characterSet);
  }

  /**
   * Get a character set as a full binary document for editing
   */
  async getAsBinaryDocument(characterSetId: string): Promise<BinaryDocument | null> {
    const characterSet = await this.storage.getById(characterSetId);
    if (!characterSet) return null;
    return characterSetToBinaryDocumentFull(characterSet);
  }

  /**
   * Sync edits from a binary document back to the character set
   *
   * @param binaryDoc - The edited binary document
   * @returns The updated character set ID
   * @throws Error if the document is not linked to a character set
   * @throws CharacterRomSyncError if the set is gone, built-in, or another size
   */
  async syncToCharacterSet(binaryDoc: BinaryDocument): Promise<string> {
    const characterSetId = getLinkedCharacterSetId(binaryDoc);
    if (!characterSetId) {
      throw new Error("Document is not linked to a character set");
    }

    const originalSet = await this.storage.getById(characterSetId);
    if (!originalSet) {
      throw new CharacterRomSyncError("missing", `The character set this ROM belongs to no longer exists. ${KEEP_WITH_SAVE_AS}`);
    }
    const name = originalSet.metadata.name;
    if (originalSet.metadata.isBuiltIn) {
      throw new CharacterRomSyncError("built-in", `"${name}" is a built-in character set and cannot be changed. ${KEEP_WITH_SAVE_AS}`);
    }
    // The set's characters are cut from these bytes by position. With bytes
    // inserted or removed every character after them would be another one.
    const size = base64ToBinary(originalSet.binaryData).length;
    if (binaryDoc.data.length !== size) {
      throw new CharacterRomSyncError(
        "size-changed",
        `The ROM is now ${binaryDoc.data.length} bytes and "${name}" holds ${size}, so it cannot be saved into the character set. ${KEEP_WITH_SAVE_AS}`,
      );
    }

    const updatedSet = binaryDocumentToCharacterSet(binaryDoc, originalSet);
    return this.storage.save(updatedSet);
  }

  /**
   * Check if a binary document has changes compared to its linked character set
   *
   * @param binaryDoc - The binary document to check
   * @returns True if the binary has unsaved changes to sync
   */
  async hasUnsyncedChanges(binaryDoc: BinaryDocument): Promise<boolean> {
    const characterSetId = getLinkedCharacterSetId(binaryDoc);
    if (!characterSetId) return false;

    const originalSet = await this.storage.getById(characterSetId);
    if (!originalSet) return false;

    // Compare binary data
    const originalBinary = base64ToBinary(originalSet.binaryData);
    if (originalBinary.length !== binaryDoc.data.length) return true;

    for (let i = 0; i < originalBinary.length; i++) {
      if (originalBinary[i] !== binaryDoc.data[i]) return true;
    }

    return false;
  }
}

/**
 * Create a CharacterRomAdapter with the default character storage
 */
export async function createCharacterRomAdapter(): Promise<CharacterRomAdapter> {
  // Same documented exception as useBinaryLibrary: this adapter exists to move
  // data between the two tools, so it needs the character editor's store. The
  // dynamic import keeps the module off the critical path for binary-only routes
  // and predates the layering rules; `ICharacterStorageAdapter` above is the seam
  // that lets callers supply their own.
  // eslint-disable-next-line no-restricted-syntax -- documented cross-tool exception, see above
  const { characterStorage } = await import("@/tools/character-editor/lib/storage/storage");

  const adapter: ICharacterStorageAdapter = {
    getAll: () => characterStorage.getAll(),
    getById: (id) => characterStorage.getById(id),
    save: (set) => characterStorage.save(set),
  };

  return new CharacterRomAdapter(adapter);
}

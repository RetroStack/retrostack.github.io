/**
 * Character ROM Editor - Binary Conversion
 *
 * Moved to `@/core/lib/rom/codec` so the binary editor can encode and decode
 * character ROMs without importing from another tool. Re-exported here because
 * 14 modules import from this path; migrating those call sites is tracked in
 * docs/follow-ups.md rather than done in the same commit as the move.
 *
 * @module lib/character-editor/import/binary
 */

export {
  bytesToCharacter,
  characterToBytes,
  parseCharacterRom,
  serializeCharacterRom,
  binaryToBase64,
  base64ToBinary,
  serializeCharacterSet,
  deserializeCharacterSet,
  convertCharacter,
  createDownloadBlob,
  downloadBlob,
} from "@/core/lib/rom/codec";

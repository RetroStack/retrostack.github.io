/**
 * Character ROM Editor - URL Compression Utilities
 *
 * Re-exports shared compression and base64url utilities.
 * This module exists for backward compatibility.
 *
 * @module lib/character-editor/storage/compression
 */

export {
  base64urlEncode,
  base64urlDecode,
  compressData,
  decompressData,
} from "@/lib/storage/sharingUtils";

/**
 * Binary Editor - Sharing Utilities
 *
 * Functions for encoding/decoding binary data into shareable URLs.
 * Uses compressed format with DEFLATE compression and base64url encoding.
 *
 * @module lib/binary-editor/storage/sharing
 */

import {
  base64urlEncode,
  base64urlDecode,
  compressData,
  decompressData,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
  formatFileSize,
  type UrlLengthStatus,
} from "@/core/lib/storage/sharingUtils";

// Re-export shared utilities for convenience
export {
  MAX_RECOMMENDED_URL_LENGTH,
  MAX_URL_LENGTH,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
  formatFileSize,
} from "@/core/lib/storage/sharingUtils";

/**
 * Share format version prefix
 */
const SHARE_VERSION_PREFIX = "1:";

/**
 * Shared binary data structure
 */
export interface SharedBinaryData {
  /** Document name */
  name: string;
  /** Binary data */
  data: Uint8Array;
  /** Optional description */
  description?: string;
}

/**
 * Encode binary data for sharing using compressed format.
 *
 * Binary format before compression:
 * [name:UTF8\0][desc:UTF8\0][binary data]
 *
 * @param name - Document name
 * @param data - Binary data
 * @param description - Optional description
 * @returns Encoded string with version prefix
 */
export function encodeBinaryData(name: string, data: Uint8Array, description: string = ""): string {
  const encoder = new TextEncoder();
  const nameBytes = encoder.encode(name);
  const descBytes = encoder.encode(description);

  // Calculate total size: name + null + desc + null + data
  const headerSize = nameBytes.length + 1 + descBytes.length + 1;
  const payload = new Uint8Array(headerSize + data.length);

  let offset = 0;

  // Write name + null terminator
  payload.set(nameBytes, offset);
  offset += nameBytes.length;
  payload[offset++] = 0;

  // Write description + null terminator
  payload.set(descBytes, offset);
  offset += descBytes.length;
  payload[offset++] = 0;

  // Write binary data
  payload.set(data, offset);

  // Compress and encode
  const compressed = compressData(payload);
  return SHARE_VERSION_PREFIX + base64urlEncode(compressed);
}

/**
 * Decode shared binary data from encoded format.
 *
 * @param encoded - Encoded string with version prefix
 * @returns Decoded binary data and metadata
 * @throws Error if format is invalid
 */
export function decodeBinaryData(encoded: string): SharedBinaryData {
  try {
    // Validate version prefix
    if (!encoded.startsWith(SHARE_VERSION_PREFIX)) {
      throw new Error("Invalid share format: missing version prefix");
    }

    // Decode and decompress
    const base64Data = encoded.slice(SHARE_VERSION_PREFIX.length);
    const compressed = base64urlDecode(base64Data);
    const payload = decompressData(compressed);

    // Parse null-terminated strings
    const decoder = new TextDecoder();
    let offset = 0;

    // Find name (null-terminated)
    const nameEnd = payload.indexOf(0, offset);
    if (nameEnd === -1) {
      throw new Error("Invalid share format: name not terminated");
    }
    const name = decoder.decode(payload.slice(offset, nameEnd));
    offset = nameEnd + 1;

    // Find description (null-terminated)
    const descEnd = payload.indexOf(0, offset);
    if (descEnd === -1) {
      throw new Error("Invalid share format: description not terminated");
    }
    const description = decoder.decode(payload.slice(offset, descEnd));
    offset = descEnd + 1;

    // Remaining bytes are binary data
    const data = payload.slice(offset);

    return {
      name,
      data,
      description: description || undefined,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Invalid share format")) {
      throw error;
    }
    throw new Error(`Failed to decode shared binary: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Create a share URL from encoded data
 */
/**
 * The link Share makes for a binary, or why it cannot. Whether it can be shared is decided by the
 * length of the URL it produces: compression makes any estimate from the byte count wrong both ways.
 */
export function shareLink(name: string, data: Uint8Array, description = ""): { url: string | null; error: string | null; status: UrlLengthStatus | null } {
  try {
    const url = createShareUrl(encodeBinaryData(name, data, description));
    const status = getUrlLengthStatus(url);
    if (status === "error") {
      return { url: null, error: "Generated URL exceeds the maximum length. Please export the file instead.", status };
    }
    return { url, error: null, status };
  } catch (e) {
    return { url: null, error: e instanceof Error ? e.message : "Failed to generate share URL", status: null };
  }
}

export function createShareUrl(encoded: string): string {
  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/tools/binary-rom-editor/shared`
      : "/tools/binary-rom-editor/shared";

  return `${baseUrl}#${encoded}`;
}

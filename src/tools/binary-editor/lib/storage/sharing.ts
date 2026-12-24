/**
 * Binary Editor - Sharing Utilities
 *
 * Functions for encoding/decoding binary data into shareable URLs.
 * Uses compressed format with DEFLATE compression and base64url encoding.
 *
 * @module lib/binary-editor/storage/sharing
 */

import { decodeFramedShare, encodeFramedShare, shareUrlFor, type UrlLengthStatus } from "@/core/lib/storage/sharingUtils";
import { errorMessage } from "@/core/lib/errors";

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
  return encodeFramedShare(SHARE_VERSION_PREFIX, [], name, description, data);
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
    const { name, description, payload: data } = decodeFramedShare(SHARE_VERSION_PREFIX, encoded, 0);

    return {
      name,
      data,
      description: description || undefined,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Invalid share format")) {
      throw error;
    }
    throw new Error(`Failed to decode shared binary: ${errorMessage(error, "Unknown error")}`);
  }
}

/** Where a shared binary opens */
const SHARED_PAGE_PATH = "/tools/binary-rom-editor/shared";

/**
 * Create a share URL from encoded data
 */
export function createShareUrl(encoded: string): string {
  return shareUrlFor(SHARED_PAGE_PATH, encoded).url;
}

/**
 * The link Share makes for a binary, or why it cannot. Whether it can be shared is decided by the
 * length of the URL it produces: compression makes any estimate from the byte count wrong both ways.
 */
export function shareLink(name: string, data: Uint8Array, description = ""): { url: string | null; error: string | null; status: UrlLengthStatus | null } {
  try {
    const { url, status } = shareUrlFor(SHARED_PAGE_PATH, encodeBinaryData(name, data, description));
    if (status === "error") {
      return { url: null, error: "Generated URL exceeds the maximum length. Please export the file instead.", status };
    }
    return { url, error: null, status };
  } catch (e) {
    return { url: null, error: errorMessage(e, "Failed to generate share URL"), status: null };
  }
}

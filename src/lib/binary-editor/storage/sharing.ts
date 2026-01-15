/**
 * Binary Editor - Sharing Utilities
 *
 * Functions for encoding/decoding binary data into shareable URLs.
 * Uses compressed format with DEFLATE compression and base64url encoding.
 *
 * @module lib/binary-editor/storage/sharing
 */

import { deflateSync, inflateSync } from "fflate";

/**
 * Share format version prefix
 */
const SHARE_VERSION_PREFIX = "1:";

/**
 * Maximum URL length recommendation
 * URLs over this length may not work in all browsers/platforms
 */
export const MAX_RECOMMENDED_URL_LENGTH = 2000;

/**
 * Maximum URL length (absolute limit)
 */
export const MAX_URL_LENGTH = 8000;

/**
 * Maximum recommended file size for sharing (in bytes)
 * After compression, files larger than this may exceed URL limits
 */
export const MAX_RECOMMENDED_SIZE = 2048;

/**
 * Encode a Uint8Array to base64url string (URL-safe, no padding)
 */
function base64urlEncode(data: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < data.length; i++) {
    binary += String.fromCharCode(data[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Decode a base64url string to Uint8Array
 */
function base64urlDecode(str: string): Uint8Array {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = (4 - (base64.length % 4)) % 4;
  base64 += "=".repeat(pad);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Compress data using DEFLATE algorithm
 */
function compressData(data: Uint8Array): Uint8Array {
  return deflateSync(data, { level: 9 });
}

/**
 * Decompress DEFLATE-compressed data
 */
function decompressData(data: Uint8Array): Uint8Array {
  return inflateSync(data);
}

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
export function encodeBinaryData(
  name: string,
  data: Uint8Array,
  description: string = ""
): string {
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
export function createShareUrl(encoded: string): string {
  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/tools/binary-rom-editor/shared`
      : "/tools/binary-rom-editor/shared";

  return `${baseUrl}#${encoded}`;
}

/**
 * Extract encoded data from a share URL
 */
export function extractFromUrl(url: string): string | null {
  try {
    const hashIndex = url.indexOf("#");
    if (hashIndex === -1) return null;
    return url.slice(hashIndex + 1);
  } catch {
    return null;
  }
}

/**
 * Get the hash from the current URL
 */
export function getHashFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash;
  return hash ? hash.slice(1) : null;
}

/**
 * Check if a share URL is within recommended length
 */
export function isUrlWithinRecommendedLength(url: string): boolean {
  return url.length <= MAX_RECOMMENDED_URL_LENGTH;
}

/**
 * Check if a share URL is within absolute maximum length
 */
export function isUrlWithinMaxLength(url: string): boolean {
  return url.length <= MAX_URL_LENGTH;
}

/**
 * Get URL length status
 */
export function getUrlLengthStatus(url: string): "ok" | "warning" | "error" {
  if (url.length <= MAX_RECOMMENDED_URL_LENGTH) return "ok";
  if (url.length <= MAX_URL_LENGTH) return "warning";
  return "error";
}

/**
 * Estimate the URL length for binary data with compression.
 *
 * Compression ratio varies based on content:
 * - Repetitive data: ~10-30% of original
 * - Random/varied data: ~70-100% of original
 *
 * We use a conservative 60% compression ratio for estimates.
 */
export function estimateUrlLength(dataSize: number): number {
  // Header overhead: name/desc (estimate ~50 chars average)
  const headerOverhead = 50;

  // Conservative compression ratio: assume 60% of original size
  const compressedBytes = Math.ceil((dataSize + headerOverhead) * 0.6);

  // Base64url encoding adds ~33% overhead, plus "1:" prefix
  const base64Length = Math.ceil(compressedBytes * 1.34) + 2;

  // URL base path overhead
  const urlOverhead = 50;

  return base64Length + urlOverhead;
}

/**
 * Check if binary data can be shared
 */
export function canShare(dataSize: number): {
  canShare: boolean;
  estimatedLength: number;
  status: "ok" | "warning" | "error";
  message: string;
} {
  const estimatedLength = estimateUrlLength(dataSize);

  if (estimatedLength <= MAX_RECOMMENDED_URL_LENGTH) {
    return {
      canShare: true,
      estimatedLength,
      status: "ok",
      message: "Binary data can be shared",
    };
  }

  if (estimatedLength <= MAX_URL_LENGTH) {
    return {
      canShare: true,
      estimatedLength,
      status: "warning",
      message: `URL may be too long for some platforms (~${estimatedLength} chars). Consider exporting the file instead.`,
    };
  }

  return {
    canShare: false,
    estimatedLength,
    status: "error",
    message: `Binary data is too large to share (${dataSize} bytes). Maximum shareable size is approximately ${MAX_RECOMMENDED_SIZE} bytes. Please export the file instead.`,
  };
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

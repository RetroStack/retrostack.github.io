/**
 * Shared URL Sharing Utilities
 *
 * Common utilities for encoding/decoding data into shareable URLs.
 * Used by both character editor and binary editor sharing modules.
 *
 * @module lib/storage/sharingUtils
 */

import { deflateSync, Inflate } from "fflate";

// ============================================================================
// URL Length Constants
// ============================================================================

/**
 * Maximum URL length recommendation
 * URLs over this length may not work in all browsers/platforms
 */
export const MAX_RECOMMENDED_URL_LENGTH = 2000;

/**
 * Maximum URL length (absolute limit)
 */
export const MAX_URL_LENGTH = 8000;

// ============================================================================
// Base64url Encoding/Decoding
// ============================================================================

/**
 * Encode a Uint8Array to base64url string (URL-safe, no padding)
 *
 * Base64url replaces + with -, / with _, and removes = padding.
 * This is safe for use in URL fragments without additional encoding.
 */
export function base64urlEncode(data: Uint8Array): string {
  // Convert Uint8Array to binary string
  let binary = "";
  for (let i = 0; i < data.length; i++) {
    binary += String.fromCharCode(data[i]);
  }

  // Standard base64 encode, then convert to base64url
  const base64 = btoa(binary);
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Decode a base64url string to Uint8Array
 */
export function base64urlDecode(str: string): Uint8Array {
  // Convert base64url to standard base64
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");

  // Add padding back if needed
  const pad = (4 - (base64.length % 4)) % 4;
  base64 += "=".repeat(pad);

  // Decode base64 to binary string
  const binary = atob(base64);

  // Convert binary string to Uint8Array
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ============================================================================
// Compression Utilities
// ============================================================================

/**
 * Compress data using DEFLATE algorithm
 *
 * Uses maximum compression level (9) for smallest output.
 */
export function compressData(data: Uint8Array): Uint8Array {
  return deflateSync(data, { level: 9 });
}

/**
 * Largest compressed payload a decode accepts.
 *
 * Every consumer of `decompressData` feeds it bytes decoded from a URL
 * fragment, and the mint side enforces MAX_URL_LENGTH (8000 chars). Twice
 * that in raw bytes is generous headroom for any link this app produced;
 * anything larger is a crafted link.
 */
export const MAX_COMPRESSED_SHARE_BYTES = 16 * 1024;

/**
 * Largest payload a decode will inflate.
 *
 * DEFLATE expands at most ~1032:1, so an attacker-crafted fragment small
 * enough to paste into a URL can decompress to hundreds of megabytes on the
 * main thread. No legitimate share carried by a URL approaches this cap.
 */
export const MAX_DECOMPRESSED_SHARE_BYTES = 4 * 1024 * 1024;

/** Input slice size for the streaming inflate - bounds work between checks. */
const INFLATE_SLICE_BYTES = 4096;

/**
 * Decompress DEFLATE-compressed share data, with hard size caps.
 *
 * @throws Error when the compressed input or the inflated output exceeds
 *   what a legitimate share link can carry - one click on a crafted link
 *   must not OOM the tab.
 */
export function decompressData(data: Uint8Array): Uint8Array {
  if (data.length > MAX_COMPRESSED_SHARE_BYTES) {
    throw new Error("Share data is larger than any valid share link");
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  const inflator = new Inflate((chunk) => {
    total += chunk.length;
    chunks.push(chunk);
  });

  // Push the input in slices and re-check the output between slices, so a
  // hostile stream is stopped after one bounded step instead of inflating in
  // a single unbounded synchronous call.
  if (data.length === 0) {
    inflator.push(data, true);
  }
  for (let i = 0; i < data.length; i += INFLATE_SLICE_BYTES) {
    if (total > MAX_DECOMPRESSED_SHARE_BYTES) {
      throw new Error("Share data is too large to decompress safely");
    }
    const end = Math.min(i + INFLATE_SLICE_BYTES, data.length);
    inflator.push(data.subarray(i, end), end === data.length);
  }
  if (total > MAX_DECOMPRESSED_SHARE_BYTES) {
    throw new Error("Share data is too large to decompress safely");
  }

  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

// ============================================================================
// URL Utilities
// ============================================================================

/**
 * Extract encoded data from a share URL (hash fragment)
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
 * URL length status type
 */
export type UrlLengthStatus = "ok" | "warning" | "error";

/**
 * Get URL length status
 */
export function getUrlLengthStatus(url: string): UrlLengthStatus {
  if (url.length <= MAX_RECOMMENDED_URL_LENGTH) return "ok";
  if (url.length <= MAX_URL_LENGTH) return "warning";
  return "error";
}

// ============================================================================
// Formatting Utilities (Re-exported from shared utils)
// ============================================================================

export { formatFileSize } from "@/core/lib/utils/formatting";

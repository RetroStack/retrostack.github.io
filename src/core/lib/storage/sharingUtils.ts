/**
 * Shared URL Sharing Utilities
 *
 * Common utilities for encoding/decoding data into shareable URLs.
 * Used by both character editor and binary editor sharing modules.
 *
 * @module lib/storage/sharingUtils
 */

import { deflateSync } from "fflate";
import { inflateCapped, InflateLimitError } from "@/core/lib/inflateCapped";
import { base64UrlToBytes, bytesToBase64Url } from "@/core/lib/encoding/base64";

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
  return bytesToBase64Url(data);
}

/**
 * Decode a base64url string to Uint8Array
 */
export function base64urlDecode(str: string): Uint8Array {
  return base64UrlToBytes(str);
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

/**
 * Decompress DEFLATE-compressed share data, with hard size caps.
 *
 * @throws Error when the compressed input or the inflated output exceeds
 *   what a legitimate share link can carry - one click on a crafted link
 *   must not OOM the tab.
 */
/** Why a share cannot be opened: it does not decode, it holds more than a share may, or its sizes are not ones a share can have. */
export type ShareDecodeKind = "damaged" | "too-large" | "dimensions";

/**
 * A share that cannot be opened. Its message is for whoever followed the
 * link; what the decoder caught is its `cause`, for the console. A decoder's
 * own words ("Invalid share format: name not terminated") tell that person
 * nothing they can act on.
 */
export class ShareDecodeError extends Error {
  readonly kind: ShareDecodeKind;

  constructor(kind: ShareDecodeKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ShareDecodeError";
    this.kind = kind;
  }
}

/** What is said of a link that does not decode: cut short on its way, mistyped, or no share link at all. */
export const DAMAGED_SHARE_LINK = "This link is damaged or incomplete. Ask the sender for a new link.";

/** What a decoder threw, as the refusal to show: its own where it already says why, and a damaged link otherwise. */
export function asShareDecodeError(error: unknown): ShareDecodeError {
  return error instanceof ShareDecodeError ? error : new ShareDecodeError("damaged", DAMAGED_SHARE_LINK, { cause: error });
}

export function decompressData(data: Uint8Array): Uint8Array {
  if (data.length > MAX_COMPRESSED_SHARE_BYTES) {
    throw new ShareDecodeError("too-large", "Share data is larger than any valid share link");
  }

  // Read a slice at a time and stopped at the limit, so a hostile stream
  // costs one bounded step instead of a single unbounded synchronous call.
  try {
    return inflateCapped(data, { format: "raw", maxBytes: MAX_DECOMPRESSED_SHARE_BYTES });
  } catch (error) {
    if (error instanceof InflateLimitError) throw new ShareDecodeError("too-large", "Share data is too large to decompress safely", { cause: error });
    throw error;
  }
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
 * What is said of a share link by how long it is: one sentence a status,
 * for every share dialog and every agent tool that makes a link. Each had
 * its own, and one dialog said that a file was too large three times over.
 */
export const URL_LENGTH_MESSAGES: Readonly<Record<UrlLengthStatus, string>> = {
  ok: "Ready to share.",
  warning: "This link is long, and some browsers and services may cut it short.",
  error: "Too large to share as a link. Send it as a file instead.",
};

/**
 * Get URL length status
 */
export function getUrlLengthStatus(url: string): UrlLengthStatus {
  if (url.length <= MAX_RECOMMENDED_URL_LENGTH) return "ok";
  if (url.length <= MAX_URL_LENGTH) return "warning";
  return "error";
}

// ============================================================================
// Framed shares
// ============================================================================

/** What a framed share holds besides its payload. */
export interface FramedShare {
  header: Uint8Array;
  name: string;
  description: string;
  payload: Uint8Array;
}

/**
 * A share's link text. Its bytes are a fixed header, which a format may leave
 * empty, a name and a description, each ended by a zero byte, and the
 * payload; compressed, base64url-encoded, and prefixed with the format's
 * version.
 */
export function encodeFramedShare(prefix: string, header: ArrayLike<number>, name: string, description: string, payload: Uint8Array): string {
  const encoder = new TextEncoder();
  const nameBytes = encoder.encode(name);
  const descriptionBytes = encoder.encode(description);

  // The two zero bytes that end the texts are the ones the array starts with.
  const bytes = new Uint8Array(header.length + nameBytes.length + 1 + descriptionBytes.length + 1 + payload.length);
  let offset = 0;
  bytes.set(header, offset);
  offset += header.length;
  bytes.set(nameBytes, offset);
  offset += nameBytes.length + 1;
  bytes.set(descriptionBytes, offset);
  offset += descriptionBytes.length + 1;
  bytes.set(payload, offset);

  return prefix + base64urlEncode(compressData(bytes));
}

/**
 * Open a framed share. `checkHeader` runs before the name is read, for a
 * format to refuse a header it cannot use before anything is made of the
 * rest. A frame that is not whole throws "Invalid share format: ...".
 */
export function decodeFramedShare(prefix: string, encoded: string, headerLength: number, checkHeader?: (header: Uint8Array) => void): FramedShare {
  if (!encoded.startsWith(prefix)) {
    throw new Error("Invalid share format: missing version prefix");
  }
  const data = decompressData(base64urlDecode(encoded.slice(prefix.length)));

  if (data.length < headerLength) {
    throw new Error("Invalid share format: payload too short to carry a header");
  }
  const header = data.slice(0, headerLength);
  checkHeader?.(header);

  const nameEnd = data.indexOf(0, headerLength);
  if (nameEnd === -1) {
    throw new Error("Invalid share format: name not terminated");
  }
  const descriptionEnd = data.indexOf(0, nameEnd + 1);
  if (descriptionEnd === -1) {
    throw new Error("Invalid share format: description not terminated");
  }

  const decoder = new TextDecoder();
  return {
    header,
    name: decoder.decode(data.slice(headerLength, nameEnd)),
    description: decoder.decode(data.slice(nameEnd + 1, descriptionEnd)),
    payload: data.slice(descriptionEnd + 1),
  };
}

/**
 * The address of a share: the page at `path`, with the share in the
 * fragment, which no server is sent; and how long the address is.
 */
export function shareUrlFor(path: string, encoded: string): { url: string; status: UrlLengthStatus } {
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}${path}#${encoded}`;
  return { url, status: getUrlLengthStatus(url) };
}

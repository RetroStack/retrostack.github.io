/**
 * Base64
 *
 * Bytes to base64 text and back, once. Nine places each had their own loop
 * around `btoa` and `atob`, differing in two ways that matter:
 *
 * - **Size.** `String.fromCharCode(...bytes)` passes every byte as an
 *   argument, and a file of any real size overflows the limit on those. The
 *   encoder here goes in chunks.
 * - **What bad input does.** `base64ToBytes` throws, as `atob` does;
 *   `tryBase64ToBytes` answers null. A caller that needs a third answer (an
 *   empty array, an error of its own) wraps one of these in a line.
 *
 * Pure, and safe in a worker: `btoa`, `atob` and the text coders are global
 * in both.
 *
 * @module core/lib/encoding/base64
 */

/** Bytes per `fromCharCode` call: far below any engine's argument limit. */
const CHUNK = 0x8000;

/** Bytes as base64 text. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  return btoa(binary);
}

/** Base64 text as bytes. Throws, as `atob` does, on text that is not base64. */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Base64 text as bytes, or null where the text is not base64. */
export function tryBase64ToBytes(base64: string): Uint8Array | null {
  try {
    return base64ToBytes(base64);
  } catch {
    return null;
  }
}

/**
 * Bytes as base64url text: `-` for `+`, `_` for `/`, and no padding. Safe in
 * a URL fragment as it stands.
 */
export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Base64url text as bytes. Throws on text that is not base64url. */
export function base64UrlToBytes(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  return base64ToBytes(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
}

/** Text as the base64 of its UTF-8 bytes: `btoa` alone takes only Latin-1. */
export function utf8ToBase64(text: string): string {
  return bytesToBase64(new TextEncoder().encode(text));
}

/** The text whose UTF-8 bytes the base64 holds. Throws on text that is not base64. */
export function base64ToUtf8(base64: string): string {
  return new TextDecoder().decode(base64ToBytes(base64));
}

/** Bytes as a `data:` URL of the given type. */
export function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  return `data:${mimeType};base64,${bytesToBase64(bytes)}`;
}

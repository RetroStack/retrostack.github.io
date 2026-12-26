/**
 * Getting a file out of the filesystem and onto the disk
 *
 * The three payload encodings need three different Blobs, and getting that
 * wrong is silently destructive: a byte payload written as text would be
 * mangled by UTF-8 encoding, and a ROM downloaded that way is corrupt with no
 * error anywhere to say so.
 *
 * @module core/vfs/lib/blob
 */

import type { VfsPayload } from "@/core/vfs/lib/types";

/** How JSON is written out. Two spaces, so a downloaded file is readable. */
const JSON_INDENT = 2;

/** The MIME type a payload is handed to the browser as. */
export function mimeTypeFor(payload: VfsPayload): string {
  switch (payload.encoding) {
    case "text":
      return "text/plain;charset=utf-8";
    case "json":
      return "application/json;charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

/**
 * A payload as the bytes its download holds: what an archive writes for the
 * file, so that it reads the same in the archive as downloaded alone.
 */
export function payloadToBytes(payload: VfsPayload): Uint8Array {
  switch (payload.encoding) {
    case "text":
      return new TextEncoder().encode(payload.data);
    case "json":
      return new TextEncoder().encode(JSON.stringify(payload.data, null, JSON_INDENT));
    default:
      return payload.data;
  }
}

/**
 * A payload as a Blob.
 *
 * Bytes are copied into a fresh `Uint8Array` rather than passed through: a
 * stored payload may be a view onto a larger buffer, and handing that view's
 * buffer to `Blob` would write out everything around it as well.
 */
export function payloadToBlob(payload: VfsPayload): Blob {
  const type = mimeTypeFor(payload);

  switch (payload.encoding) {
    case "text":
      return new Blob([payload.data], { type });
    case "json":
      return new Blob([JSON.stringify(payload.data, null, JSON_INDENT)], { type });
    default:
      return new Blob([new Uint8Array(payload.data)], { type });
  }
}

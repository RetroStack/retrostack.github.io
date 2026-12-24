/**
 * A document's stored bytes, decoded.
 *
 * Both stores keep the bytes as base64. A payload that would not decode used
 * to become an empty array: the document opened as zero bytes with nothing
 * logged, and its first edit auto-saved that over the stored bytes for good.
 * It is refused instead, and the stored record is left as it is.
 *
 * @module tools/binary-editor/lib/storage/storedBytes
 */

import { base64ToBytes } from "@/tools/binary-editor/lib/utils/conversion";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

export const DAMAGED_DOCUMENT = "This document's data is damaged and cannot be opened.";

export function decodeStoredBytes(id: string, stored: unknown): Uint8Array {
  const bytes = typeof stored === "string" ? base64ToBytes(stored) : null;
  if (bytes) return bytes;

  const held = typeof stored === "string" ? `${stored.length} characters` : `a ${typeof stored}`;
  log.error(`the stored data of document "${id}" cannot be decoded (${held})`);
  throw new Error(DAMAGED_DOCUMENT);
}

/**
 * The bytes the font parser reads
 *
 * opentype.js reads TrueType, OpenType and WOFF. A WOFF2 file it refuses, in
 * words meant for whoever builds with it, so one is unpacked into the font it
 * wraps before the parser sees it. The Brotli decoder that takes is a chunk of
 * its own, fetched when a WOFF2 file is chosen and not before.
 *
 * Shared by the import worker and the main-thread fallback.
 *
 * @module tools/character-editor/lib/import/fontBytes
 */

import { isWoff2, Woff2Error, woff2ToSfnt } from "@/tools/character-editor/lib/import/woff2";

/** A lazily loaded part of the importer did not arrive; a visitor can only retry the load. */
export const FONT_SUPPORT_FAILED = "Font support failed to load. Reload the page and try again.";

/** What a visitor is told of a font the parser gave up on: its own reasons are for a developer. */
export const FONT_UNREADABLE = "This font file could not be read.";

/** A font file's bytes as the parser takes them: a WOFF2 file unpacked, any other as it came. */
export async function parsableFontBytes(file: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(file);
  if (!isWoff2(bytes)) return file;
  let decompress: (compressed: Uint8Array, size: number) => Uint8Array;
  try {
    ({ decompress } = await import("brotli/decompress"));
  } catch {
    throw new Error(FONT_SUPPORT_FAILED);
  }
  return woff2ToSfnt(bytes, decompress).buffer;
}

/** The error to show for a font that could not be loaded: ours as they are, the parser's reworded. */
export function fontReadError(error: unknown): Error {
  if (error instanceof Woff2Error) return error;
  if (error instanceof Error && error.message === FONT_SUPPORT_FAILED) return error;
  return new Error(FONT_UNREADABLE);
}

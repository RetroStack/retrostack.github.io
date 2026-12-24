/**
 * The bytes the font parser reads
 *
 * opentype.js reads TrueType, OpenType and WOFF. A WOFF2 file it refuses, in
 * words meant for whoever builds with it, so one is unpacked into the font it
 * wraps before the parser sees it. The Brotli decoder that takes is a chunk of
 * its own, fetched when a WOFF2 file is chosen and not before.
 *
 * The decoder is driven through its lower entry point, `BrotliDecompress`, and
 * not the package's `decompress(bytes, size)`. That one treats the size as a
 * first guess: each block of the stream that will not fit has it allocate a
 * larger buffer and go on, and a stream of a few hundred bytes can ask for
 * gigabytes. Here the output is a buffer of the size the file's own directory
 * lists, and the first attempt to replace it ends the decoding.
 *
 * Shared by the import worker and the main-thread fallback.
 *
 * @module tools/character-editor/lib/import/fontBytes
 */

import type { BrotliDecompress } from "brotli/dec/decode.js";
import { isWoff2, WOFF2_DAMAGED, Woff2Error, woff2ToSfnt, type BrotliDecoder } from "@/tools/character-editor/lib/import/woff2";

/** A lazily loaded part of the importer did not arrive; a visitor can only retry the load. */
export const FONT_SUPPORT_FAILED = "Font support failed to load. Reload the page and try again.";

/** What a visitor is told of a font the parser gave up on: its own reasons are for a developer. */
export const FONT_UNREADABLE = "This font file could not be read.";

/**
 * A Brotli decoder that unpacks into `size` bytes and no more.
 *
 * The decoder makes room for a block that will not fit by assigning its sink a
 * larger buffer. This sink refuses the assignment, so the stream is given up at
 * that block's header: at most one buffer of the size plus one block (16 MB)
 * was allocated on the way, and none of the block was unpacked.
 */
export function brotliWithin(decode: typeof BrotliDecompress): BrotliDecoder {
  return (compressed, size) => {
    const unpacked = new Uint8Array(size);
    let taken = 0;
    let written = 0;
    decode(
      {
        read(target, at, count) {
          const given = Math.min(count, compressed.length - taken);
          target.set(compressed.subarray(taken, taken + given), at);
          taken += given;
          return given;
        },
      },
      {
        get buffer() {
          return unpacked;
        },
        set buffer(_larger: Uint8Array) {
          throw new Woff2Error(WOFF2_DAMAGED);
        },
        write(chunk, count) {
          if (written + count > size) throw new Woff2Error(WOFF2_DAMAGED);
          unpacked.set(chunk.subarray(0, count), written);
          written += count;
          return count;
        },
      },
    );
    return unpacked.subarray(0, written);
  };
}

/** A font file's bytes as the parser takes them: a WOFF2 file unpacked, any other as it came. */
export async function parsableFontBytes(file: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(file);
  if (!isWoff2(bytes)) return file;
  let decode: typeof BrotliDecompress;
  try {
    ({ BrotliDecompress: decode } = await import("brotli/dec/decode.js"));
  } catch {
    throw new Error(FONT_SUPPORT_FAILED);
  }
  return woff2ToSfnt(bytes, brotliWithin(decode)).buffer;
}

/** Whether reading the same file again could end differently: only when a part of the importer did not load. */
export function isUnreadableFont(error: Error): boolean {
  return error.message !== FONT_SUPPORT_FAILED;
}

/** The error to show for a font that could not be loaded: ours as they are, the parser's reworded. */
export function fontReadError(error: unknown): Error {
  if (error instanceof Woff2Error) return error;
  if (error instanceof Error && error.message === FONT_SUPPORT_FAILED) return error;
  return new Error(FONT_UNREADABLE, { cause: error });
}

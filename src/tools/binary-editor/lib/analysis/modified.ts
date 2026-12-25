/**
 * Which bytes are not the saved copy's.
 *
 * Asked by offset and counted only when the count is wanted: the grid draws
 * a screenful of a file that may hold sixteen million bytes, and an insert
 * near the start moves every byte after it. A set of the offsets would be
 * built on each edit, and for that insert would hold nearly all of them.
 *
 * @module tools/binary-editor/lib/analysis/modified
 */

/** The offsets that differ from the saved copy: as much of a `Set<number>` as is asked of one. */
export interface ModifiedOffsets {
  has(offset: number): boolean;
  readonly size: number;
}

/** The offsets of `current` whose byte `saved` does not hold there, bytes past its end included. */
export function modifiedSince(saved: Uint8Array, current: Uint8Array): ModifiedOffsets {
  const differs = (offset: number) => offset >= saved.length || saved[offset] !== current[offset];
  let counted: number | undefined;
  return {
    has: (offset) => saved !== current && offset >= 0 && offset < current.length && differs(offset),
    get size() {
      if (counted === undefined) {
        counted = 0;
        if (saved !== current) for (let offset = 0; offset < current.length; offset++) if (differs(offset)) counted++;
      }
      return counted;
    },
  };
}

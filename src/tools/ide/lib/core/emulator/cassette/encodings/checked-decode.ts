/**
 * What a decoder found wrong with a tape it decoded all the same.
 *
 * A recording carries something to check it by: a checksum, a parity bit, a
 * second copy. The bytes are given whatever the check says, since a damaged
 * program is still most of a program; the problems say what not to trust.
 * Each is a sentence, and there are a handful at most however bad the tape:
 * the bytes that failed are counted, not listed.
 */
export interface CheckedDecode {
  bytes: Uint8Array;
  problems: string[];
}

/** A byte as it is written in a message: two hex digits. */
export const hex2 = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");

/** "3 bytes", "1 record": a count with its word, as a sentence has it. */
export const counted = (count: number, word: string) => `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;

/** A checksum that does not match, of a block or a record by its name; none where it does. */
export function checksumProblem(what: string, its: string, onTape: number, made: number): string[] {
  return onTape === made ? [] : [`${what} fails its checksum: the tape has ${hex2(onTape)} where ${its} bytes make ${hex2(made)}.`];
}

/** The bytes that failed their parity check, where the tape has nothing to mend them from; none where none did. */
export function parityProblem(failed: number[], of: number): string[] {
  if (failed.length === 0) return [];
  return [`${failed.length.toLocaleString("en-US")} of ${counted(of, "byte")} ${failed.length === 1 ? "fails its" : "fail their"} parity check (the first at offset ${failed[0]}).`];
}

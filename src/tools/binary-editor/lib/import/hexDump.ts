/**
 * Hex dump parser
 *
 * A file's bytes written out to be read: `xxd`'s output, a monitor's
 * "FF00: A9 00" listing, or the bytes alone.
 *
 * A row is hex digits in groups of whole bytes, separated by spaces. It may
 * open with the address of its first byte and a colon, and such a row may
 * close with the bytes again as text, which is not data. A row without an
 * address carries on from the byte before it.
 *
 * Every row is read once, from left to right: this runs on the page's thread,
 * on files of megabytes, and for every text file Auto-Detect is asked about.
 *
 * @module tools/binary-editor/lib/import/hexDump
 */

import { MAX_FILE_SIZE, dataTooLargeMessage } from "@/tools/binary-editor/lib/storage/keys";

export interface HexDumpParseResult {
  /** The bytes, from the lowest address to the highest */
  data: Uint8Array;
  /** The lowest address, when any row gave one */
  startAddress?: number;
  /** The highest address, when any row gave one */
  endAddress?: number;
  warnings: string[];
}

export class HexDumpParseError extends Error {
  /**
   * @param line - The 1-based line the row is on, counted as an editor counts,
   *   blank lines included. Left out for what is wrong with the dump as a whole.
   */
  constructor(
    message: string,
    public line?: number,
    public content?: string,
  ) {
    super(line !== undefined ? `Hex dump parse error at line ${line}: ${message}` : `Hex dump parse error: ${message}`);
    this.name = "HexDumpParseError";
  }
}

/** A row's address: up to eight hex digits and a colon, as xxd and a monitor write it, with `$` or `0x` allowed. */
const ADDRESS = /^[^\S\r\n]*(?:\$|0x)?([0-9A-Fa-f]{1,8}):/;
/** Whole bytes: xxd writes two to a group, and its plain form a whole row as one. */
const WHOLE_BYTES = /^(?:[0-9A-Fa-f]{2})+$/;

/** What is wrong with a row: the group that is not hex bytes. */
interface BadRow {
  bad: string;
}

/**
 * The widest row a dump is written in with its text beside it: xxd stops at
 * 256 bytes. A row with more is bytes alone, which is also what keeps the
 * search for the text from being made at every gap of a row of any length.
 */
const WIDEST_ROW_WITH_TEXT = 256;

/** A byte as a dump shows it beside the row: itself where it can be printed, a full stop where it cannot. */
const shownAs = (byte: number) => (byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".");

/**
 * Whether what follows `from` in `line` is the text of `bytes`.
 *
 * It cannot be told by what it holds alone ("ABCD" beside 41 42 43 44 is all
 * hex digits), nor by its length alone (a third byte set two spaces off is as
 * long as the text of the two before it). It is the text when it is what the
 * bytes spell, one character to a byte. An editor may have taken spaces off
 * its end: those stood for bytes that are spaces, `endingSpaces` of them.
 */
function isTextOf(bytes: number[], endingSpaces: number, line: string, from: number): boolean {
  const length = line.length - from;
  const missing = bytes.length - length;
  if (missing < 0 || missing > endingSpaces) return false;
  for (let i = 0; i < length; i++) {
    if (line[from + i] !== shownAs(bytes[i]!)) return false;
  }
  return true;
}

/** One row, read once from left to right: its address when it gives one, and its bytes. */
function parseRow(line: string): { address?: number; bytes: number[] } | BadRow {
  const prefix = ADDRESS.exec(line);
  const address = prefix ? parseInt(prefix[1]!, 16) : undefined;
  const bytes: number[] = [];
  /** How many of the last bytes read are spaces. */
  let endingSpaces = 0;

  const part = /(\s+)|(\S+)/g;
  part.lastIndex = prefix ? prefix[0].length : 0;
  for (let found = part.exec(line); found; found = part.exec(line)) {
    const group = found[2];
    if (group === undefined) {
      // Only a row that gives its address has the bytes again as text, after a gap of two spaces or more.
      const textMayFollow = prefix && found[0].length >= 2 && bytes.length > 0 && bytes.length <= WIDEST_ROW_WITH_TEXT;
      if (textMayFollow && isTextOf(bytes, endingSpaces, line, part.lastIndex)) break;
      continue;
    }
    if (!WHOLE_BYTES.test(group)) return { bad: group };
    for (let i = 0; i < group.length; i += 2) {
      const byte = parseInt(group.slice(i, i + 2), 16);
      bytes.push(byte);
      endingSpaces = byte === 0x20 ? endingSpaces + 1 : 0;
    }
  }
  return { ...(address !== undefined && { address }), bytes };
}

/** A group named in a message: its start, when it is longer than anyone would read. */
const named = (group: string) => (group.length > 24 ? `${group.slice(0, 24)}…` : group);

const linesOf = (content: string) => content.split("\n").map((line) => line.replace(/\r$/, ""));

/**
 * Parse a hex dump
 *
 * @throws HexDumpParseError for a row that is not hex bytes, a dump with no
 *   bytes, and one whose addresses span more than the editor opens
 */
export function parseHexDump(content: string): HexDumpParseResult {
  const rows: { address: number; bytes: number[] }[] = [];
  let next = 0;
  let addressed = false;
  let start = Infinity;
  let end = 0;

  for (const [index, line] of linesOf(content).entries()) {
    if (line.trim() === "") continue;
    const row = parseRow(line);
    if ("bad" in row) throw new HexDumpParseError(`'${named(row.bad)}' is not hex bytes`, index + 1, line);
    if (row.address !== undefined) addressed = true;
    const address = row.address ?? next;
    next = address + row.bytes.length;
    if (row.bytes.length === 0) continue;
    rows.push({ address, bytes: row.bytes });
    start = Math.min(start, address);
    end = Math.max(end, next);
  }

  if (rows.length === 0) throw new HexDumpParseError("No bytes found");
  const size = end - start;
  if (size > MAX_FILE_SIZE) throw new HexDumpParseError(dataTooLargeMessage(size));

  // Between two addresses: 0xFF, as an erased EPROM reads and as the Intel HEX importer fills.
  const data = new Uint8Array(size).fill(0xff);
  for (const row of rows) data.set(row.bytes, row.address - start);
  return { data, ...(addressed && { startAddress: start, endAddress: end - 1 }), warnings: [] };
}

/** Whether every line of `content` that is not blank is a row of a hex dump, and there is at least one byte. */
export function isHexDump(content: string): boolean {
  let bytes = 0;
  for (const line of linesOf(content)) {
    if (line.trim() === "") continue;
    const row = parseRow(line);
    if ("bad" in row) return false;
    bytes += row.bytes.length;
  }
  return bytes > 0;
}

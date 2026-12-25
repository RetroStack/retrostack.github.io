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

/** The bytes of groups of hex digits separated by spaces. */
function bytesOf(text: string): number[] | BadRow {
  const bytes: number[] = [];
  for (const group of text.split(/\s+/)) {
    if (group === "") continue;
    if (!WHOLE_BYTES.test(group)) return { bad: group };
    for (let i = 0; i < group.length; i += 2) bytes.push(parseInt(group.slice(i, i + 2), 16));
  }
  return bytes;
}

/** One row: its address when it gives one, and its bytes. */
function parseRow(line: string): { address?: number; bytes: number[] } | BadRow {
  const prefix = ADDRESS.exec(line);
  if (!prefix) {
    const bytes = bytesOf(line);
    return Array.isArray(bytes) ? { bytes } : bytes;
  }
  const address = parseInt(prefix[1]!, 16);
  const rest = line.slice(prefix[0].length);

  /*
   * The text beside the bytes. It cannot be told by what it holds: "ABCD"
   * beside the bytes 41 42 43 44 is all hex digits. It is told by its length,
   * one character to a byte, after a gap of two spaces or more. An editor may
   * have taken spaces off its end, which stood for bytes that are spaces.
   */
  const gap = /\s{2,}/g;
  for (let found = gap.exec(rest); found; found = gap.exec(rest)) {
    const before = bytesOf(rest.slice(0, found.index));
    if (!Array.isArray(before)) break;
    const beside = rest.slice(found.index + found[0].length);
    const missing = before.length - beside.length;
    if (before.length > 0 && missing >= 0 && before.slice(before.length - missing).every((byte) => byte === 0x20)) {
      return { address, bytes: before };
    }
  }
  const bytes = bytesOf(rest);
  return Array.isArray(bytes) ? { address, bytes } : bytes;
}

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
    if ("bad" in row) throw new HexDumpParseError(`'${row.bad}' is not hex bytes`, index + 1, line);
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

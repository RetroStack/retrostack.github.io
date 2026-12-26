/**
 * What kind of file the Disassembler has been handed, and where its bytes
 * load.
 *
 * A program file is seldom bytes alone. Intel HEX and S-records are text
 * that gives each stretch of bytes its address; a Commodore PRG begins with
 * its load address; a CP/M COM loads at 0100; a TRS-80 CMD is load blocks
 * and the address to start at. Taken for bytes at 0000, a HEX file is listed
 * as the ASCII of its text and a PRG's address as its first instruction.
 *
 * HEX and S-records are known by what they hold, the others by their names,
 * which is all there is to know them by. A file that is none of these is
 * bytes, and says nothing of where it loads.
 *
 * A CMD's records as trs-80.com's page on TRS-80 file formats gives them: a
 * load block is 01, a count, the address low byte first, and the data, the
 * count being the data and its two address bytes modulo 256; 02 is the
 * transfer address and the last record; 05 is a name, and 03 to 1F are
 * passed over, each with a count of the bytes that follow. That a count of 0
 * there is 256 is not on the page: it is how a load block's count wraps.
 *
 * @module tools/ide/lib/disassembler/containers
 */

import { isIntelHex, parseIntelHex } from "@/core/lib/rom/intelHexParser";
import { isSRecord, parseSRecord } from "@/core/lib/rom/sRecordParser";
import { hexByte } from "@/tools/ide/lib/hex";

export type ContainerKind = "raw" | "intel-hex" | "s-record" | "prg" | "com" | "cmd";

export const CONTAINER_LABELS: Record<ContainerKind, string> = {
  raw: "Raw binary",
  "intel-hex": "Intel HEX",
  "s-record": "Motorola S-record",
  prg: "Commodore PRG",
  com: "CP/M COM",
  cmd: "TRS-80 CMD",
};

export interface OpenedBinary {
  container: ContainerKind;
  /** The bytes to disassemble: what the file holds, out of its wrapping. */
  bytes: Uint8Array;
  /** Where they load, where the file says. Null for bytes that say nothing. */
  address: number | null;
  /** Where the program starts, where the file says. */
  entry: number | null;
}

/** What a 16-bit address reaches: no file here describes more. */
const ADDRESS_SPACE = 0x10000;

/** Whether every byte is one a text file holds: a HEX or S-record file is text, and a binary all but never is. */
function isText(data: Uint8Array): boolean {
  for (const byte of data) {
    if (byte !== 0x09 && byte !== 0x0a && byte !== 0x0d && (byte < 0x20 || byte > 0x7e)) return false;
  }
  return data.length > 0;
}

/** A TRS-80 CMD's load blocks as one image, and its transfer address. Null where the file is no CMD at all. */
function readCmd(data: Uint8Array): Pick<OpenedBinary, "bytes" | "address" | "entry"> | null {
  // A load module opens with a record: a file that opens with anything else is something else named .cmd.
  if (data.length < 2 || data[0]! < 0x01 || data[0]! > 0x1f) return null;
  const blocks: { address: number; bytes: Uint8Array }[] = [];
  let entry: number | null = null;
  let at = 0;
  const cutShort = () => new Error(`This TRS-80 CMD is cut short: the record at byte ${at} runs past the end of the file.`);

  while (at < data.length) {
    const type = data[at]!;
    if (at + 2 > data.length) throw cutShort();
    const count = data[at + 1]!;
    if (type === 0x01) {
      // The count is the data and its two address bytes, modulo 256: 3 is one byte, 2 is 256.
      const length = ((count - 3) & 0xff) + 1;
      if (at + 4 + length > data.length) throw cutShort();
      blocks.push({ address: data[at + 2]! | (data[at + 3]! << 8), bytes: data.subarray(at + 4, at + 4 + length) });
      at += 4 + length;
    } else if (type === 0x02) {
      if (at + 4 > data.length) throw cutShort();
      entry = data[at + 2]! | (data[at + 3]! << 8);
      // The last record: what follows it is the padding of a disk's sector.
      break;
    } else if (type >= 0x03 && type <= 0x1f) {
      // A name, or a record a loader passes over.
      const length = count || 256;
      if (at + 2 + length > data.length) throw cutShort();
      at += 2 + length;
    } else {
      throw new Error(`This TRS-80 CMD has a record of type ${hexByte(type)} at byte ${at}, which no loader reads.`);
    }
  }
  if (blocks.length === 0) return null;

  const start = Math.min(...blocks.map((block) => block.address));
  const end = Math.max(...blocks.map((block) => block.address + block.bytes.length));
  const bytes = new Uint8Array(end - start);
  for (const block of blocks) bytes.set(block.bytes, block.address - start);
  return { bytes, address: start, entry };
}

/**
 * Open a file as what it is. Throws, with the reason, for a file that is one
 * of these kinds and cannot be read: listing it as bytes would list its
 * wrapping as code.
 */
export function openContainer(name: string, data: Uint8Array): OpenedBinary {
  const lower = name.toLowerCase();
  const named = (...endings: string[]) => endings.some((ending) => lower.endsWith(ending));

  if (isText(data)) {
    const text = new TextDecoder().decode(data);
    // Known by what it holds; or by its name where its first record is the damaged one.
    if (isIntelHex(text) || (named(".hex", ".ihx", ".ihex") && text.trimStart().startsWith(":"))) {
      const read = parseIntelHex(text, ADDRESS_SPACE);
      return { container: "intel-hex", bytes: read.data, address: read.startAddress, entry: null };
    }
    if (isSRecord(text) || (named(".s19", ".s28", ".s37", ".srec", ".mot") && /^S\d/.test(text.trimStart()))) {
      const read = parseSRecord(text, ADDRESS_SPACE);
      return { container: "s-record", bytes: read.data, address: read.startAddress, entry: read.entryPoint ?? null };
    }
  }

  // The first two bytes are the address the rest loads at.
  if (named(".prg") && data.length >= 2) {
    return { container: "prg", bytes: data.subarray(2), address: data[0]! | (data[1]! << 8), entry: null };
  }
  // CP/M loads a program at the start of its transient program area.
  if (named(".com")) return { container: "com", bytes: data, address: 0x0100, entry: null };
  // The IDE saves a CMD as .cmd.bin, a name Windows does not run.
  if (named(".cmd", ".cmd.bin")) {
    const cmd = readCmd(data);
    if (cmd) return { container: "cmd", ...cmd };
  }
  return { container: "raw", bytes: data, address: null, entry: null };
}

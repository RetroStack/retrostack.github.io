/**
 * A built program as a file a machine can load.
 *
 * The assembler knows where each stretch of a program goes. A file of the
 * bytes alone has lost that, and no machine can load it; each of the others
 * here carries the addresses in the way some machine reads them.
 *
 * - PRG, the Commodore's: the load address, low byte first, then the bytes.
 * - CMD, the TRS-80's load module: a load block is 01, a length that is the
 *   data plus its two address bytes modulo 256, the address low byte first
 *   and at most 256 bytes of data; the transfer address is 02 02 and the
 *   address, and comes last. (As trs-80.com's page on TRS-80 file formats
 *   has it.)
 * - Intel HEX and Motorola S19, through the writers the Binary ROM Editor
 *   uses, a record for each stretch at its own address.
 *
 * No file is saved under a name Windows runs. A TRS-80 load module is a CMD
 * file, and to Windows a file named .cmd is a script: opened, it is run a
 * line at a time by the command interpreter. What a program's bytes are is
 * up to whoever wrote it, and a program may come by a shared link, so a CMD
 * is saved as .cmd.bin and whoever wants the other name takes the .bin off.
 *
 * @module tools/ide/lib/program-formats
 */

import { toIntelHex } from "@/core/lib/rom/intelHexWriter";
import { toSRecord } from "@/core/lib/rom/sRecordWriter";
import { programImage } from "@/tools/ide/lib/core/assembler/segments";
import type { ProgramSegment } from "@/tools/ide/lib/types/assembler";
import type { ProgramFormat } from "@/tools/ide/lib/types/machine-config";

export const PROGRAM_FORMATS: Record<ProgramFormat, { label: string; extension: string; text: boolean; description: string }> = {
  bin: { label: "Raw Binary", extension: "bin", text: false, description: "the bytes alone from the lowest address, with nothing to say where they load" },
  prg: { label: "Commodore PRG", extension: "prg", text: false, description: "the load address and then the bytes, as a C64 LOADs" },
  cmd: {
    label: "TRS-80 CMD",
    // Not "cmd": see below.
    extension: "cmd.bin",
    text: false,
    description:
      "load blocks and the address to start at, as a TRS-80 DOS runs; saved as .cmd.bin, since Windows runs a file named .cmd as a script: take the .bin off for a TRS-80 or an emulator",
  },
  hex: { label: "Intel HEX", extension: "hex", text: true, description: "text records with each stretch's address" },
  s19: { label: "Motorola S19", extension: "s19", text: true, description: "S1 text records with each stretch's address, and an S9 with the start" },
};

/** The formats in the order they are offered. */
export const PROGRAM_FORMAT_IDS = ["bin", "prg", "cmd", "hex", "s19"] as const satisfies readonly ProgramFormat[];

/** A built program: its stretches of bytes by address, and where it starts. */
export interface BuiltProgram {
  origin: number;
  segments: ProgramSegment[];
}

/** The most data a CMD load block carries: its length byte counts the two address bytes too, and wraps at 256. */
const CMD_BLOCK_BYTES = 256;

function cmdFile({ origin, segments }: BuiltProgram): Uint8Array {
  const file: number[] = [];
  for (const { address, bytes } of segments) {
    for (let at = 0; at < bytes.length; at += CMD_BLOCK_BYTES) {
      const data = bytes.subarray(at, at + CMD_BLOCK_BYTES);
      const loadAt = address + at;
      file.push(0x01, (data.length + 2) & 0xff, loadAt & 0xff, (loadAt >> 8) & 0xff, ...data);
    }
  }
  // The transfer address: where the program starts.
  file.push(0x02, 0x02, origin & 0xff, (origin >> 8) & 0xff);
  return Uint8Array.from(file);
}

/** A text file's lines but its last, which is the record that ends it. */
const dataRecords = (file: string) => file.trimEnd().split("\n").slice(0, -1);
const asBytes = (lines: string[]) => new TextEncoder().encode(lines.join("\n") + "\n");

/** The program in `format`, as the file's bytes. The two text formats are their text. */
export function programFile(program: BuiltProgram, format: ProgramFormat): Uint8Array {
  const { origin, segments } = program;
  switch (format) {
    case "bin":
      return programImage(segments).bytes;
    case "prg": {
      const image = programImage(segments);
      return Uint8Array.from([image.address & 0xff, (image.address >> 8) & 0xff, ...image.bytes]);
    }
    case "cmd":
      return cmdFile(program);
    case "hex":
      // Each stretch's records at its own address, and one record to end them all.
      return asBytes([...segments.flatMap((segment) => dataRecords(toIntelHex(segment.bytes, { startAddress: segment.address }))), ":00000001FF"]);
    case "s19":
      return asBytes([
        ...segments.flatMap((segment) => dataRecords(toSRecord(segment.bytes, { startAddress: segment.address, format: "S19" }))),
        // The S9 that ends the file says where the program starts.
        toSRecord(new Uint8Array(0), { startAddress: origin, format: "S19" }).trimEnd(),
      ]);
  }
}

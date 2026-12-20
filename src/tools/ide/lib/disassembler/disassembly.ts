/**
 * The Disassembler's work, apart from its page: disassembling a binary at an
 * address, writing operands in a syntax's style, and the `.asm` export.
 *
 * The page and its agent tools both call these, so what an agent reads is
 * what the page lists and exports.
 */

import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import type { SyntaxProfile } from "@/tools/ide/lib/types/assembler";
import type { CpuDefinition, DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";

/** The most instructions one disassembly lists. */
/** What a 16-bit address reaches. A file longer than this is listed as far as it. */
export const ADDRESS_SPACE = 0x10000;

/** The address field's hex text as a number; empty or invalid text is 0. */
export function parseAddress(hex: string): number {
  return parseInt(hex, 16) || 0;
}

/** Format a hex address value according to the syntax profile's preferred hex format. */
export function formatHexValue(value: number, width: 2 | 4, profile: SyntaxProfile): string {
  const raw = width === 4
    ? (value & 0xffff).toString(16).toUpperCase().padStart(4, "0")
    : (value & 0xff).toString(16).toUpperCase().padStart(2, "0");
  const fmt = profile.hexFormats[0];
  if (!fmt) return `0x${raw}`;
  if (fmt.prefix) return `${fmt.prefix}${raw}`;
  if (fmt.suffix) {
    // Leading zero if starts with A-F (standard assembler convention)
    const needs0 = /^[A-F]/.test(raw);
    return `${needs0 ? "0" : ""}${raw}${fmt.suffix}`;
  }
  return `0x${raw}`;
}

/**
 * Post-process disassembler operand text to match the selected syntax profile.
 * Transforms hex formats and indirect addressing syntax.
 */
export function formatForSyntax(text: string, profile: SyntaxProfile): string {
  if (!text) return text;
  let result = text;

  const fmt = profile.hexFormats[0];
  if (fmt) {
    // Transform 0xNN and 0xNNNN hex values
    result = result.replace(/0x([0-9A-F]{1,4})/g, (_, hex: string) => {
      if (fmt.prefix) return `${fmt.prefix}${hex}`;
      if (fmt.suffix) {
        const needs0 = /^[A-F]/.test(hex);
        return `${needs0 ? "0" : ""}${hex}${fmt.suffix}`;
      }
      return `0x${hex}`;
    });
  }

  // Transform indirect syntax: (REG) → [REG] for bracket-style profiles
  if (profile.indirectSyntax === "brackets") {
    result = result.replace(/\(([A-Z]{2,3}(?:[+-]\d+)?)\)/g, "[$1]");
  }

  return result;
}

/**
 * Disassemble `bytes` loaded at `address`: every instruction the file holds
 * whole, and the bytes of one it ends inside.
 *
 * No more of a file is listed than an address reaches. A longer one used to
 * be gone round again, the same addresses a second time.
 */
export function disassembleBinary(bytes: Uint8Array, cpu: CpuDefinition, address: number): DisassembledInstruction[] {
  if (bytes.length === 0) return [];
  const data = bytes.length > ADDRESS_SPACE ? bytes.subarray(0, ADDRESS_SPACE) : bytes;
  try {
    // Where an address is in the file: how far round the address space it is
    // from the load address. A file loaded near the top goes on at 0000; those
    // bytes were read as 00.
    const readByte = (a: number): number => {
      const offset = (a - address) & 0xffff;
      return offset < data.length ? data[offset] : 0;
    };
    const listing: DisassembledInstruction[] = [];
    // How far into the file the listing has got.
    let at = 0;
    for (const instr of cpu.disassemble(address, data.length, readByte)) {
      if (at >= data.length) break;
      if (at + instr.bytes.length > data.length) {
        // The file ends inside this instruction. What is there is listed as
        // bytes: the rest was read as 00 and shown as if the file had it.
        for (; at < data.length; at++) {
          listing.push({ address: (address + at) & 0xffff, bytes: [data[at]], mnemonic: "DB", operands: `0x${hexByte(data[at])}`, size: 1 });
        }
        break;
      }
      listing.push(instr);
      at += instr.bytes.length;
    }
    return listing;
  } catch {
    return [];
  }
}

/** The listing as the page shows it, an instruction a line: address, bytes, mnemonic and operands. */
export function formatListing(instructions: readonly DisassembledInstruction[], profile: SyntaxProfile): string {
  return instructions
    .map((instr) => {
      const bytes = instr.bytes.map((b) => hexByte(b)).join(" ");
      return `${hexWord(instr.address)}  ${bytes.padEnd(12)}${instr.mnemonic.padEnd(5)} ${formatForSyntax(instr.operands, profile)}`.trimEnd();
    })
    .join("\n");
}

export interface AsmExport {
  instructions: readonly DisassembledInstruction[];
  profile: SyntaxProfile;
  address: number;
  fileName: string;
  cpuName: string;
}

/** The `.asm` source Export writes: a header, the ORG, then each instruction with its address and bytes as a comment. */
export function exportAsm({ instructions, profile, address, fileName, cpuName }: AsmExport): string {
  const comment = profile.commentPrefixes[0] || ";";
  const dp = profile.directivePrefix;
  const lines: string[] = [];

  // A file's name is not the site's text, and a line break in one would end
  // the comment and start a line of the name's choosing.
  lines.push(`${comment} Disassembly of ${(fileName || "binary").replace(/[\r\n\u000b\u000c\u0085\u2028\u2029]+/g, " ")}`);
  lines.push(`${comment} CPU: ${cpuName}`);
  lines.push(`${comment} Syntax: ${profile.label}`);
  lines.push(`${comment} Generated by Retro Assembly IDE`);
  lines.push("");
  lines.push(`        ${dp}ORG     ${formatHexValue(address, 4, profile)}`);
  lines.push("");

  for (const instr of instructions) {
    const mnemonic = instr.mnemonic;
    const operands = formatForSyntax(instr.operands, profile);
    const asm = operands
      ? `${mnemonic.padEnd(8)}${operands}`
      : mnemonic;
    const bytesStr = instr.bytes.map(b => hexByte(b)).join(" ");
    lines.push(
      `        ${asm.padEnd(24)}${comment} ${hexWord(instr.address)}: ${bytesStr}`
    );
  }

  lines.push("");
  return lines.join("\n");
}

/** The export's file name: the binary's, with `.asm` for its extension, or added to a name that has none. */
export function asmFileName(fileName: string): string {
  return fileName
    ? fileName.replace(/(\.[^.]+)?$/, ".asm")
    : "disassembly.asm";
}

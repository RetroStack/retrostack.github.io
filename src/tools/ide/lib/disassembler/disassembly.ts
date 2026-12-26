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

/**
 * The mnemonics that send a program somewhere else, by processor: its jumps,
 * calls and branches. An instruction with one of these that names an address
 * outright goes to that address.
 */
const FLOW_MNEMONICS: Record<string, ReadonlySet<string>> = (() => {
  const intel = new Set(["JMP", "JNZ", "JZ", "JNC", "JC", "JPO", "JPE", "JP", "JM", "CALL", "CNZ", "CZ", "CNC", "CC", "CPO", "CPE", "CP", "CM"]);
  const mos = new Set(["JMP", "JSR", "BCC", "BCS", "BEQ", "BMI", "BNE", "BPL", "BVC", "BVS"]);
  return {
    z80: new Set(["JP", "JR", "CALL", "DJNZ"]),
    i8080: intel,
    i8085: intel,
    m6502: mos,
    m6510: mos,
    m6800: new Set(["JMP", "JSR", "BSR", "BRA", "BHI", "BLS", "BCC", "BCS", "BNE", "BEQ", "BVC", "BVS", "BPL", "BMI", "BGE", "BLT", "BGT", "BLE"]),
  };
})();

/** A hex number as a disassembler writes one: 0x7000, $7000 or 7000H. */
const HEX_LITERAL = /0x([0-9A-F]{1,4})|\$([0-9A-F]{1,4})|\b([0-9][0-9A-F]{0,4})H\b/g;

/**
 * Where a jump, call or branch goes, and where in its operands that address
 * is written. Null for any other instruction, and for one that goes where a
 * register or a memory cell says: JP (HL), JMP ($C000), JMP 0,X.
 */
function flowTarget(instr: DisassembledInstruction, cpuId: string): { address: number; at: number; length: number } | null {
  if (!FLOW_MNEMONICS[cpuId]?.has(instr.mnemonic)) return null;
  if (/[([]/.test(instr.operands) || /,\s*[XY]$/i.test(instr.operands)) return null;
  const written = [...instr.operands.matchAll(HEX_LITERAL)].at(-1);
  if (!written) return null;
  return { address: parseInt(written[1] ?? written[2] ?? written[3]!, 16), at: written.index, length: written[0].length };
}

/** The name given to an address a listing jumps to. */
export const labelFor = (address: number): string => `L${hexWord(address)}`;

/**
 * The addresses a listing's jumps, calls and branches go to that are the
 * start of one of its own instructions: where a label can stand. An address
 * outside the listing, or inside an instruction, has no line to stand on.
 */
export function labelTargets(instructions: readonly DisassembledInstruction[], cpuId: string): Set<number> {
  const starts = new Set(instructions.map((instr) => instr.address));
  const targets = new Set<number>();
  for (const instr of instructions) {
    const target = flowTarget(instr, cpuId);
    if (target && starts.has(target.address)) targets.add(target.address);
  }
  return targets;
}

/** An instruction's operands in a syntax's style, with the address it goes to written as its label where that address has one. */
export function operandsFor(instr: DisassembledInstruction, profile: SyntaxProfile, labels?: ReadonlySet<number>): string {
  const target = labels && flowTarget(instr, profile.cpu);
  if (!target || !labels.has(target.address)) return formatForSyntax(instr.operands, profile);
  return formatForSyntax(instr.operands.slice(0, target.at), profile) + labelFor(target.address) + formatForSyntax(instr.operands.slice(target.at + target.length), profile);
}

/**
 * The listing as the page shows it, an instruction a line: address, bytes,
 * mnemonic and operands. With `labels`, a line of its own for each before the
 * instruction it names.
 */
export function formatListing(instructions: readonly DisassembledInstruction[], profile: SyntaxProfile, labels?: ReadonlySet<number>): string {
  return instructions
    .flatMap((instr) => {
      const bytes = instr.bytes.map((b) => hexByte(b)).join(" ");
      const line = `${hexWord(instr.address)}  ${bytes.padEnd(12)}${instr.mnemonic.padEnd(5)} ${operandsFor(instr, profile, labels)}`.trimEnd();
      return labels?.has(instr.address) ? [`${labelFor(instr.address)}:`, line] : [line];
    })
    .join("\n");
}

export interface AsmExport {
  instructions: readonly DisassembledInstruction[];
  profile: SyntaxProfile;
  address: number;
  fileName: string;
  cpuName: string;
  /** The addresses to give labels, from `labelTargets`. Without it every address is written as a number. */
  labels?: ReadonlySet<number>;
}

/**
 * The `.asm` source Export writes: a header, the ORG, then each instruction
 * with its address and bytes as a comment. With `labels`, the places the
 * listing jumps to are named, so the source still builds with its ORG moved.
 */
export function exportAsm({ instructions, profile, address, fileName, cpuName, labels }: AsmExport): string {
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
    if (labels?.has(instr.address)) lines.push(`${labelFor(instr.address)}:`);
    const mnemonic = instr.mnemonic;
    const operands = operandsFor(instr, profile, labels);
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

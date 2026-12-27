/**
 * Watch expression evaluator.
 *
 * Supports:
 *   Register names:  A, BC, HL, SP, PC, IX, IY, etc.
 *   Memory byte:     $4000  or  0x4000
 *   Memory word:     w$4000  or  w0x4000
 *   Indirect byte:   (HL)  (BC)  (DE)  (SP)  (IX)  (IY)
 *   Indirect word:   w(HL)  w(SP)  etc.
 *   Range:           $4000-$400F  (hex dump)
 */

import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { parseNumOrNull } from "@/tools/ide/lib/parse-num";
import { getFlagValue, getRegisterValue, hasByteStackPointer, type RegisterValue } from "./register-value";

// All recognized Z80/8080 register names (case-insensitive)
const REG_NAMES = new Set([
  "a", "b", "c", "d", "e", "h", "l", "f",
  "af", "bc", "de", "hl", "sp", "pc", "ix", "iy",
  "i", "r",
  "a'", "b'", "c'", "d'", "e'", "h'", "l'", "f'",
  "af'", "bc'", "de'", "hl'",
  // 6502
  "x", "y", "s", "p",
  // 6800
  "cc", "ccr",
]);

/** Parse a hex address ($FF, 0xFF, FFh). Rejects plain decimals to keep watch syntax unambiguous. */
function parseHexAddr(s: string): number | null {
  const trimmed = s.trim();
  if (!/^(\$|0x|[0-9a-f]+h$)/i.test(trimmed)) return null;
  const v = parseNumOrNull(trimmed);
  return v !== null ? v & 0xffff : null;
}

function formatRegister(rv: RegisterValue): string {
  return rv.width === 16 ? hexWord(rv.value) : hexByte(rv.value);
}

/**
 * Evaluate a watch expression against current CPU/machine state.
 *
 * @param cpuType the CPU component type ("z80-cpu", "m6502-cpu" …); decides register widths.
 */
export function evaluateWatch(
  expr: string,
  cpuState: Record<string, unknown>,
  readByte: (addr: number) => number,
  cpuType?: string,
): string {
  const trimmed = expr.trim();
  if (!trimmed) return "";

  // A word as this processor stores one: the 6800 high byte first, the rest low
  // byte first. Every word was read low byte first, and came out swapped on a 6800.
  const bigEndian = cpuType !== undefined && /^m68/.test(cpuType);
  const readWord = (addr: number) => {
    const first = readByte(addr & 0xffff);
    const second = readByte((addr + 1) & 0xffff);
    return bigEndian ? (first << 8) | second : first | (second << 8);
  };
  // Where a register points. The 6502's stack pointer is the low byte of an
  // address in the stack page; taken as it stood, (SP) read zero page.
  const pointer = (name: string, value: number) => (/^sp?$/i.test(name) && hasByteStackPointer(cpuType) ? 0x0100 | (value & 0xff) : value & 0xffff);

  // Range: $4000-$400F
  const rangeMatch = trimmed.match(/^(\$[0-9a-fA-F]+|0x[0-9a-fA-F]+)-(\$[0-9a-fA-F]+|0x[0-9a-fA-F]+)$/);
  if (rangeMatch) {
    const start = parseHexAddr(rangeMatch[1]);
    const end = parseHexAddr(rangeMatch[2]);
    if (start !== null && end !== null && end >= start) {
      const len = Math.min(end - start + 1, 32); // cap at 32 bytes
      const bytes: string[] = [];
      for (let i = 0; i < len; i++) {
        bytes.push(hexByte(readByte((start + i) & 0xffff)));
      }
      return bytes.join(" ");
    }
    return "??";
  }

  // Word indirect: w(REG)
  const wIndirectMatch = trimmed.match(/^w\(([a-zA-Z']+)\)$/i);
  if (wIndirectMatch) {
    const reg = getRegisterValue(wIndirectMatch[1], cpuState, cpuType);
    if (reg) return hexWord(readWord(pointer(wIndirectMatch[1], reg.value)));
    return "??";
  }

  // Byte indirect: (REG)
  const indirectMatch = trimmed.match(/^\(([a-zA-Z']+)\)$/i);
  if (indirectMatch) {
    const reg = getRegisterValue(indirectMatch[1], cpuState, cpuType);
    if (reg) return hexByte(readByte(pointer(indirectMatch[1], reg.value)));
    return "??";
  }

  // Word at address: w$4000 or w0x4000
  if (trimmed.toLowerCase().startsWith("w")) {
    const addr = parseHexAddr(trimmed.slice(1));
    if (addr !== null) return hexWord(readWord(addr));
  }

  // Byte at address: $4000 or 0x4000
  const addr = parseHexAddr(trimmed);
  if (addr !== null) {
    return hexByte(readByte(addr));
  }

  // Register name — pairs are composed from their halves, width comes from the register.
  const lower = trimmed.toLowerCase();
  if (REG_NAMES.has(lower)) {
    const reg = getRegisterValue(trimmed, cpuState, cpuType);
    if (reg) return formatRegister(reg);
  }

  // A flag by its letter, where the state names them and no register has the name: C on a 6502.
  const flag = getFlagValue(trimmed, cpuState);
  if (flag !== null) return flag ? "1" : "0";
  if (REG_NAMES.has(lower)) return "??";

  // Try as a raw key of the state that is a number or a yes-or-no (e.g. "halted")
  const rawVal = cpuState[trimmed] ?? cpuState[lower];
  if (typeof rawVal === "number") {
    return rawVal <= 0xff ? hexByte(rawVal) : hexWord(rawVal);
  }
  if (typeof rawVal === "boolean") {
    return rawVal ? "1" : "0";
  }

  return "??";
}

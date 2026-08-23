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
import { getRegisterValue, type RegisterValue } from "./register-value";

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
    if (reg) {
      const lo = readByte(reg.value & 0xffff);
      const hi = readByte((reg.value + 1) & 0xffff);
      return hexWord(lo | (hi << 8));
    }
    return "??";
  }

  // Byte indirect: (REG)
  const indirectMatch = trimmed.match(/^\(([a-zA-Z']+)\)$/i);
  if (indirectMatch) {
    const reg = getRegisterValue(indirectMatch[1], cpuState, cpuType);
    if (reg) return hexByte(readByte(reg.value & 0xffff));
    return "??";
  }

  // Word at address: w$4000 or w0x4000
  if (trimmed.toLowerCase().startsWith("w")) {
    const addr = parseHexAddr(trimmed.slice(1));
    if (addr !== null) {
      const lo = readByte(addr);
      const hi = readByte((addr + 1) & 0xffff);
      return hexWord(lo | (hi << 8));
    }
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
    return reg ? formatRegister(reg) : "??";
  }

  // Try as raw register key (e.g. "flags", "halted")
  const rawVal = cpuState[trimmed] ?? cpuState[lower];
  if (typeof rawVal === "number") {
    return rawVal <= 0xff ? hexByte(rawVal) : hexWord(rawVal);
  }
  if (typeof rawVal === "boolean") {
    return rawVal ? "1" : "0";
  }

  return "??";
}

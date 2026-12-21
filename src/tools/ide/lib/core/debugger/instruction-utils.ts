/**
 * Shared instruction analysis utilities for step-over/step-out.
 * Extracted from the emulator worker to allow reuse.
 */

import { OPCODE_TABLE } from "@/tools/ide/lib/cpu/m6502/decoder";

/** Check if opcode is a CALL-type instruction */
export function isCallInstruction(cpu: string, opcode: number, bus: { readByte(a: number): number }, pc: number): boolean {
  if (cpu === "z80" || cpu === "i8080" || cpu === "i8085") {
    if (opcode === 0xCD) return true;
    if ((opcode & 0xC7) === 0xC4) return true; // conditional CALL
    if ((opcode & 0xC7) === 0xC7) return true; // RST
    return false;
  }
  if (cpu === "m6502" || cpu === "m6510") {
    return opcode === 0x20; // JSR
  }
  if (cpu === "m6800") {
    return opcode === 0x8D || opcode === 0xAD || opcode === 0xBD; // BSR, JSR idx, JSR ext
  }
  return false;
}

/**
 * Whether the instruction at `pc` is a return: from a subroutine or from an
 * interrupt, conditional ones included. Step Out runs until one of these has
 * taken the stack above where it began.
 */
export function isReturnInstruction(cpu: string, opcode: number, bus: { readByte(a: number): number }, pc: number): boolean {
  if (cpu === "z80" || cpu === "i8080" || cpu === "i8085") {
    if (opcode === 0xC9) return true; // RET
    if ((opcode & 0xC7) === 0xC0) return true; // RET cc
    if (cpu === "z80" && opcode === 0xED) {
      const next = bus.readByte((pc + 1) & 0xffff);
      return next === 0x4D || next === 0x45; // RETI, RETN
    }
    return false;
  }
  if (cpu === "m6502" || cpu === "m6510") {
    return opcode === 0x60 || opcode === 0x40; // RTS, RTI
  }
  if (cpu === "m6800") {
    return opcode === 0x39 || opcode === 0x3B; // RTS, RTI
  }
  return false;
}

/** Get instruction size for step-over calculation */
export function getInstructionSize(cpu: string, opcode: number, bus: { readByte(a: number): number }, pc: number): number {
  if (cpu === "z80") {
    if (opcode === 0xCB || opcode === 0xED) return 2;
    if (opcode === 0xDD || opcode === 0xFD) {
      const next = bus.readByte(pc + 1);
      if (next === 0xCB) return 4; // DDCB/FDCB dd op
      // Check if instruction uses (IX+d)/(IY+d) displacement byte
      const x = (next >> 6) & 3;
      const y = (next >> 3) & 7;
      const z = next & 7;
      const usesDisp = (x === 1 && (y === 6 || z === 6)) ||
                       (x === 2 && z === 6) ||
                       (x === 0 && (z === 4 || z === 5 || z === 6) && y === 6);
      if (usesDisp) {
        // LD (IX+d),n has both displacement and immediate byte
        return (x === 0 && z === 6 && y === 6) ? 4 : 3;
      }
      // Non-indexed: prefix + base instruction size
      if ((next & 0xCF) === 0x01) return 4; // LD IX,nn
      if (next === 0x22 || next === 0x2A) return 4; // LD (nn),IX / LD IX,(nn)
      if ((next & 0xC7) === 0x06) return 3; // LD r,n (prefix + opcode + imm8)
      if ((next & 0xC7) === 0xC6) return 3; // ALU A,n (prefix + opcode + imm8)
      return 2; // PUSH/POP IX, EX (SP),IX, JP (IX), ADD IX,rp, etc.
    }
    if (opcode === 0xCD || (opcode & 0xC7) === 0xC4) return 3; // CALL
    if ((opcode & 0xC7) === 0xC7) return 1; // RST
    if ((opcode & 0xC0) === 0x00 && (opcode & 0x07) === 0x01) return 3;
    if ((opcode & 0xC0) === 0xC0 && (opcode & 0x07) === 0x02) return 3;
    if (opcode === 0xC3) return 3;
    if ((opcode & 0xC7) === 0x06) return 2;
    if ((opcode & 0xC7) === 0xC6) return 2;
    if ((opcode & 0xE7) === 0x20) return 2;
    if (opcode === 0x18) return 2;
    if (opcode === 0x10) return 2;
    if (opcode === 0x22 || opcode === 0x2A || opcode === 0x32 || opcode === 0x3A) return 3;
    if (opcode === 0xD3 || opcode === 0xDB) return 2;
    return 1;
  }
  if (cpu === "m6502" || cpu === "m6510") {
    // From the decoder's own table. The rules that stood here sized by the
    // opcode's nibbles and got JSR wrong: two bytes, so Step Over waited for
    // an address inside the call's operand.
    return OPCODE_TABLE[opcode & 0xff].bytes;
  }
  if (cpu === "i8080" || cpu === "i8085") {
    if (opcode === 0xCD || (opcode & 0xC7) === 0xC4) return 3;
    if (opcode === 0xC3 || (opcode & 0xC7) === 0xC2) return 3;
    if ((opcode & 0xCF) === 0x01) return 3;
    if (opcode === 0x22 || opcode === 0x2A || opcode === 0x32 || opcode === 0x3A) return 3;
    if ((opcode & 0xC7) === 0xC6) return 2;
    if ((opcode & 0xC7) === 0x06) return 2;
    if (opcode === 0xD3 || opcode === 0xDB) return 2;
    return 1;
  }
  if (cpu === "m6800") {
    if (opcode >= 0x80 && opcode <= 0xBF) {
      const mode = (opcode >> 4) & 0x03;
      if (mode === 0) return 2;
      if (mode === 1) return 2;
      if (mode === 2) return 2;
      return 3;
    }
    if (opcode >= 0xC0) {
      const mode = (opcode >> 4) & 0x03;
      if (mode === 0) return 2;
      if (mode === 1) return 2;
      if (mode === 2) return 2;
      return 3;
    }
    if (opcode >= 0x60 && opcode <= 0x6F) return 2;
    if (opcode >= 0x70 && opcode <= 0x7F) return 3;
    if ((opcode & 0xF0) === 0x20) return 2;
    if (opcode === 0x8D) return 2;
    return 1;
  }
  return 1;
}

/**
 * The address of a byte on the stack: `index` 0 is the top, where the last
 * push went, and each one after it was pushed earlier.
 *
 * A Z80's or an 8080's pointer is the top. A 6800's is the next free place,
 * one below it. A 6502's is that too, and only a byte: the stack is page 1,
 * and wraps within it.
 */
export function stackAddress(cpu: string, sp: number, index: number): number {
  if (cpu === "m6502" || cpu === "m6510") return 0x100 | ((sp + 1 + index) & 0xff);
  if (cpu === "m6800") return (sp + 1 + index) & 0xffff;
  return (sp + index) & 0xffff;
}

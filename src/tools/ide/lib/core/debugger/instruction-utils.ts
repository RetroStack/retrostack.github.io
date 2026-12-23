/**
 * Shared instruction analysis utilities for step-over/step-out.
 * Extracted from the emulator worker to allow reuse.
 */

/** Check if opcode is a CALL-type instruction */
export function isCallInstruction(cpu: string, opcode: number, bus: { readByte(a: number): number }, pc: number): boolean {
  if (cpu === "z80" || cpu === "i8080" || cpu === "i8085") {
    if (opcode === 0xCD) return true;
    if ((opcode & 0xC7) === 0xC4) return true; // conditional CALL
    if ((opcode & 0xC7) === 0xC7) return true; // RST
    // The 8080 and 8085 cores run these three as CALL as well. On a Z80 they are prefixes.
    if (cpu !== "z80" && (opcode === 0xDD || opcode === 0xED || opcode === 0xFD)) return true;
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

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
    const sizes: Record<number, number> = {};
    [0x00,0x08,0x0A,0x18,0x28,0x2A,0x38,0x40,0x48,0x4A,0x58,0x60,0x68,0x6A,0x78,0x88,0x8A,0x98,0x9A,0xA8,0xAA,0xB8,0xBA,0xC8,0xCA,0xD8,0xE8,0xEA,0xF8].forEach(o => sizes[o] = 1);
    if (sizes[opcode]) return sizes[opcode];
    const hi = (opcode >> 4) & 0xF;
    const lo = opcode & 0xF;
    if (lo === 0x09 || lo === 0x02 || lo === 0x00 || lo === 0x01 || lo === 0x05 || lo === 0x06 || lo === 0x04) {
      if (hi < 0x08 || (opcode & 0x1F) < 0x20) return 2;
    }
    if ((opcode & 0x1F) === 0x10) return 2;
    if (lo === 0x0C || lo === 0x0D || lo === 0x0E || lo === 0x09) return 3;
    if (opcode === 0x20 || opcode === 0x4C || opcode === 0x6C) return 3;
    if ((opcode & 0x0F) === 0x0D || (opcode & 0x0F) === 0x0E || (opcode & 0x0F) === 0x0C) return 3;
    if ((opcode & 0x0F) === 0x09 && (opcode & 0x10)) return 3;
    if ((opcode & 0x1D) === 0x19 || (opcode & 0x1D) === 0x1D) return 3;
    return 2;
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

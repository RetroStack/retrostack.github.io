/**
 * MOS 6502 Arithmetic Logic Unit (ALU)
 *
 * Implements all 6502 arithmetic, logic, shift, and rotate operations
 * with correct flag behavior. Supports BCD mode (decimal flag) for
 * ADC and SBC with NMOS flag quirks.
 */

import { M6502Registers } from "./registers";

export class M6502ALU {
  constructor(private regs: M6502Registers) {}

  /**
   * ADC — Add with Carry.
   * Returns the 8-bit result. Sets N, V, Z, C.
   * In BCD mode (D flag set), performs BCD addition with the NMOS flag behaviour: Z comes
   * from the binary sum, while N and V come from the intermediate formed after the
   * low-nibble fix-up and before the high-nibble fix-up (Bruce Clark, "Decimal Mode",
   * sequence 2).
   */
  adc(a: number, b: number): number {
    const carry = this.regs.flagC ? 1 : 0;

    // Binary addition (always computed: Z is binary even in decimal mode on NMOS)
    const binarySum = a + b + carry;
    const binaryResult = binarySum & 0xFF;
    this.regs.flagZ = binaryResult === 0;

    if (this.regs.flagD) {
      let al = (a & 0x0F) + (b & 0x0F) + carry;
      if (al >= 0x0A) al = ((al + 0x06) & 0x0F) + 0x10;
      // The intermediate the hardware exposes to N and V: high nibbles plus the fixed-up
      // low nibble, read as a signed sum for V.
      let sum = (a & 0xF0) + (b & 0xF0) + al;
      const signed = ((a & 0xF0) << 24 >> 24) + ((b & 0xF0) << 24 >> 24) + al;
      this.regs.flagN = (sum & 0x80) !== 0;
      this.regs.flagV = signed < -128 || signed > 127;
      if (sum >= 0xA0) sum += 0x60;
      this.regs.flagC = sum >= 0x100;
      return sum & 0xFF;
    }

    this.regs.flagN = (binaryResult & 0x80) !== 0;
    this.regs.flagV = ((~(a ^ b) & (a ^ binaryResult)) & 0x80) !== 0;
    this.regs.flagC = binarySum > 0xFF;
    return binaryResult;
  }

  /**
   * SBC — Subtract with Carry (borrow).
   * Returns the 8-bit result. Sets N, V, Z, C.
   * In BCD mode (D flag set), performs BCD subtraction.
   * NMOS behavior: N, V, Z based on binary result even in BCD mode.
   */
  sbc(a: number, b: number): number {
    const borrow = this.regs.flagC ? 0 : 1;

    // Binary subtraction (always computed for flags on NMOS)
    const binaryDiff = a - b - borrow;
    const binaryResult = binaryDiff & 0xFF;

    // N, Z, V are always set from binary result (NMOS behavior)
    this.regs.flagN = (binaryResult & 0x80) !== 0;
    this.regs.flagZ = binaryResult === 0;
    this.regs.flagV = (((a ^ b) & (a ^ binaryResult)) & 0x80) !== 0;

    if (this.regs.flagD) {
      // BCD subtraction
      let lo = (a & 0x0F) - (b & 0x0F) - borrow;
      let hi = (a >> 4) - (b >> 4);
      if (lo < 0) {
        lo += 10;
        hi--;
      }
      if (hi < 0) {
        hi += 10;
        this.regs.flagC = false;
      } else {
        this.regs.flagC = true;
      }
      return ((hi << 4) | (lo & 0x0F)) & 0xFF;
    } else {
      this.regs.flagC = binaryDiff >= 0;
      return binaryResult;
    }
  }

  /**
   * CMP — Compare (like SBC but result is discarded, D flag ignored).
   * Sets N, Z, C.
   */
  cmp(a: number, b: number): void {
    const result = (a - b) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagC = a >= b;
  }

  /** AND — Logical AND. Sets N, Z. Returns result. */
  and(value: number): number {
    const result = (this.regs.a & value) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** ORA — Logical inclusive OR. Sets N, Z. Returns result. */
  ora(value: number): number {
    const result = (this.regs.a | value) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** EOR — Logical exclusive OR. Sets N, Z. Returns result. */
  eor(value: number): number {
    const result = (this.regs.a ^ value) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** ASL — Arithmetic Shift Left. Old bit 7 -> C. Sets N, Z, C. */
  asl(value: number): number {
    this.regs.flagC = (value & 0x80) !== 0;
    const result = (value << 1) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** LSR — Logical Shift Right. Old bit 0 -> C. Sets N(=0), Z, C. */
  lsr(value: number): number {
    this.regs.flagC = (value & 0x01) !== 0;
    const result = (value >> 1) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** ROL — Rotate Left through Carry. Old bit 7 -> C, old C -> bit 0. */
  rol(value: number): number {
    const oldCarry = this.regs.flagC ? 1 : 0;
    this.regs.flagC = (value & 0x80) !== 0;
    const result = ((value << 1) | oldCarry) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** ROR — Rotate Right through Carry. Old bit 0 -> C, old C -> bit 7. */
  ror(value: number): number {
    const oldCarry = this.regs.flagC ? 0x80 : 0;
    this.regs.flagC = (value & 0x01) !== 0;
    const result = ((value >> 1) | oldCarry) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** INC — Increment. Sets N, Z. */
  inc(value: number): number {
    const result = (value + 1) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /** DEC — Decrement. Sets N, Z. */
  dec(value: number): number {
    const result = (value - 1) & 0xFF;
    this.regs.setNZ(result);
    return result;
  }

  /**
   * BIT — Bit Test.
   * Z from A AND value; N from bit 7 of value; V from bit 6 of value.
   */
  bit(value: number): void {
    this.regs.flagZ = (this.regs.a & value) === 0;
    this.regs.flagN = (value & 0x80) !== 0;
    this.regs.flagV = (value & 0x40) !== 0;
  }
}

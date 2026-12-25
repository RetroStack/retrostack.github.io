export interface ImmediateSpec {
  /** Which operand index provides the value */
  operandIndex: number;
  /** Byte size: 1 or 2 */
  size: number;
  /** Is this a relative offset? */
  relative?: boolean;
  /** Emit 16-bit values in big-endian byte order? (default: little-endian) */
  bigEndian?: boolean;
  /**
   * The value is the operand's displacement, as in `(IX+d)`: signed, -128 to
   * 127, and it fills the byte at this index of `bytes` rather than
   * following them, because the Z80 keeps it before the last opcode byte in
   * some forms. Such a spec has a `size` of 0: the byte is already counted.
   */
  displacementAt?: number;
}

export interface OpcodeEntry {
  /** Machine code bytes (opcode, prefix, etc.) */
  bytes: number[];
  /** Immediate/address byte specs */
  immediateBytes?: ImmediateSpec[];
  /** T-states / cycles */
  cycles: number;
  /** Optional alternate cycles (e.g., branch taken vs not taken) */
  cyclesAlt?: number;
}

export interface OpcodeTable {
  /** Look up an opcode by mnemonic and operand patterns */
  lookup(
    mnemonic: string,
    operands: { type: string; value: string | number }[]
  ): OpcodeEntry | null;
  /**
   * Whether the CPU has an instruction of this name, whatever its operands.
   * `lookup` answers null both for a name the CPU does not have and for
   * operands an instruction does not take; this tells the two apart, so the
   * error can say which.
   */
  knowsMnemonic(mnemonic: string): boolean;
}

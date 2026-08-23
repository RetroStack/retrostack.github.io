export interface ImmediateSpec {
  /** Which operand index provides the value */
  operandIndex: number;
  /** Byte size: 1 or 2 */
  size: number;
  /** Is this a relative offset? */
  relative?: boolean;
  /** Emit 16-bit values in big-endian byte order? (default: little-endian) */
  bigEndian?: boolean;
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
}

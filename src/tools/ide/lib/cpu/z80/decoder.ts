/**
 * Z80 Instruction Decoder
 *
 * Handles the Z80 prefix state machine for multi-byte opcodes:
 * - No prefix: standard 8080-compatible opcodes
 * - CB prefix: bit operations, shifts, and rotates
 * - ED prefix: extended instructions (block, 16-bit arithmetic, I/O)
 * - DD prefix: IX index register substitution
 * - FD prefix: IY index register substitution
 * - DDCB/FDCB: indexed bit operations (4-byte instructions)
 */

export const enum Prefix {
  NONE = 0,
  CB = 1,
  ED = 2,
  DD = 3,
  FD = 4,
  DDCB = 5,
  FDCB = 6,
}

/**
 * Decode the next prefix byte. Returns the new prefix state.
 * If the opcode is not a prefix, returns Prefix.NONE and the opcode should be executed.
 */
export function decodePrefix(opcode: number, currentPrefix: Prefix): Prefix | null {
  if (currentPrefix === Prefix.NONE || currentPrefix === Prefix.DD || currentPrefix === Prefix.FD) {
    switch (opcode) {
      case 0xcb:
        if (currentPrefix === Prefix.DD) return Prefix.DDCB;
        if (currentPrefix === Prefix.FD) return Prefix.FDCB;
        return Prefix.CB;
      case 0xdd:
        return Prefix.DD;
      case 0xfd:
        return Prefix.FD;
      case 0xed:
        // ED cancels DD/FD prefix
        return Prefix.ED;
    }
  }
  // Not a prefix byte
  return null;
}

/**
 * Extract fields from an opcode byte.
 * Z80 opcodes follow the pattern: xx_yyy_zzz where:
 *   x = bits 7-6
 *   y = bits 5-3
 *   z = bits 2-0
 *   p = bits 5-4 (y >> 1)
 *   q = bit 3 (y & 1)
 */
export function decodeFields(opcode: number): {
  x: number;
  y: number;
  z: number;
  p: number;
  q: number;
} {
  return {
    x: (opcode >> 6) & 3,
    y: (opcode >> 3) & 7,
    z: opcode & 7,
    p: (opcode >> 4) & 3,
    q: (opcode >> 3) & 1,
  };
}

/** Condition code table index -> (flagMask, flagValue) */
export const CONDITIONS: Array<{ mask: number; value: number }> = [
  { mask: 0x40, value: 0 },    // NZ: Z=0
  { mask: 0x40, value: 0x40 }, // Z:  Z=1
  { mask: 0x01, value: 0 },    // NC: C=0
  { mask: 0x01, value: 0x01 }, // C:  C=1
  { mask: 0x04, value: 0 },    // PO: PV=0
  { mask: 0x04, value: 0x04 }, // PE: PV=1
  { mask: 0x80, value: 0 },    // P:  S=0
  { mask: 0x80, value: 0x80 }, // M:  S=1
];

/** Check if a condition is met given the flags register */
export function conditionMet(cc: number, flags: number): boolean {
  const cond = CONDITIONS[cc];
  return (flags & cond.mask) === cond.value;
}

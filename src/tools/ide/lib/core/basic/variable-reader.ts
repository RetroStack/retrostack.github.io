/**
 * BASIC variable table reader.
 *
 * Reads the variable table from TRS-80 Level II BASIC's memory layout.
 * Variables are stored sequentially starting at the address in system pointer 0x40F9.
 *
 * Variable format (Level II BASIC):
 *   Simple numeric variable: 2-byte name + 4-byte Microsoft Binary Format (MBF) value
 *     Name byte 1: first letter of name (high bit = 0 for float, 1 for integer)
 *     Name byte 2: second letter (0 if single letter), or type indicator
 *       bit 7: set if integer variable (%)
 *       bit 6-0: second character of name
 *   Simple string variable: 2-byte name + 3-byte string descriptor
 *     Name byte 2 high bit: identifies string type
 *     Descriptor: length (1 byte), address (2 bytes LE)
 *
 * Microsoft Binary Format (MBF) 32-bit single precision:
 *   Byte 0: Exponent (biased by 128; 0 means the number is zero)
 *   Bytes 1-3: Mantissa (24 bits, high bit is sign, remaining 23 bits are fraction)
 *   The mantissa has an implicit leading 1 bit.
 */

export interface ParsedVariable {
  name: string;
  type: "number" | "string" | "integer";
  value: string | number;
  address: number;
}

/**
 * Parse a Microsoft Binary Format (MBF) 32-bit float to JavaScript number.
 * MBF32: [exponent] [sign+mantissa_hi] [mantissa_mid] [mantissa_lo]
 */
export function parseMBF32(b0: number, b1: number, b2: number, b3: number): number {
  if (b0 === 0) return 0; // Exponent 0 means zero

  const exponent = b0 - 128 - 24; // Unbias and adjust for 24-bit mantissa
  const sign = (b1 & 0x80) ? -1 : 1;

  // Build 24-bit mantissa with implicit leading 1
  const mantissa = ((b1 | 0x80) << 16) | (b2 << 8) | b3;

  return sign * mantissa * Math.pow(2, exponent);
}

/**
 * Read BASIC variables from emulator memory.
 *
 * @param readByte  Function to read a byte from memory
 * @param varStart  Start address of variable table
 * @param varEnd    End address of variable table (exclusive)
 * @returns Array of parsed variables
 */
export function readBasicVariables(
  readByte: (addr: number) => number,
  varStart: number,
  varEnd: number,
): ParsedVariable[] {
  const variables: ParsedVariable[] = [];
  let addr = varStart;

  while (addr < varEnd - 1) { // Need at least 2 bytes for name
    const nameByte1 = readByte(addr);
    const nameByte2 = readByte(addr + 1);

    // End of variable table — all zeros
    if (nameByte1 === 0 && nameByte2 === 0) break;

    // Decode variable name
    const firstChar = String.fromCharCode(nameByte1 & 0x7f);
    const secondCharCode = nameByte2 & 0x7f;
    const secondChar = secondCharCode > 0 ? String.fromCharCode(secondCharCode) : "";

    // Determine type from name byte flags
    const isString = !!(nameByte1 & 0x80) && !(nameByte2 & 0x80);
    const isInteger = !!(nameByte2 & 0x80) && !(nameByte1 & 0x80);

    if (isString) {
      // String variable: 2 name bytes + 3 descriptor bytes = 5 total
      const name = firstChar + secondChar + "$";
      const len = readByte(addr + 2);
      const strAddr = readByte(addr + 3) | (readByte(addr + 4) << 8);

      // Read string content
      let value = "";
      for (let i = 0; i < Math.min(len, 255); i++) {
        const ch = readByte(strAddr + i);
        value += (ch >= 0x20 && ch < 0x7f) ? String.fromCharCode(ch) : "?";
      }

      variables.push({ name, type: "string", value: `"${value}"`, address: addr });
      addr += 5;
    } else if (isInteger) {
      // Integer variable: 2 name bytes + 2 value bytes = 4 total
      const name = firstChar + secondChar + "%";
      const lo = readByte(addr + 2);
      const hi = readByte(addr + 3);
      let value = (hi << 8) | lo;
      if (value >= 0x8000) value -= 0x10000; // Sign-extend 16-bit

      variables.push({ name, type: "integer", value, address: addr });
      addr += 4;
    } else {
      // Numeric (float) variable: 2 name bytes + 4 MBF bytes = 6 total
      const name = firstChar + secondChar;
      const b0 = readByte(addr + 2); // exponent
      const b1 = readByte(addr + 3); // sign + mantissa high
      const b2 = readByte(addr + 4); // mantissa mid
      const b3 = readByte(addr + 5); // mantissa low
      const value = parseMBF32(b0, b1, b2, b3);

      variables.push({ name, type: "number", value, address: addr });
      addr += 6;
    }
  }

  return variables;
}

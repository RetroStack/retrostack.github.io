/**
 * Intel 8085 Assembler Opcode Table
 *
 * Extends the 8080 opcode table with RIM and SIM instruction support.
 */

import type { OpcodeTable, OpcodeEntry } from "@/tools/ide/lib/core/assembler/opcodes/types";
import { I8080OpcodeTable } from "@/tools/ide/lib/cpu/i8080/assembler";

/**
 * 8085 opcode table — extends the 8080 table with RIM and SIM instructions.
 */
export class I8085OpcodeTable implements OpcodeTable {
  private base = new I8080OpcodeTable();

  knowsMnemonic(mnemonic: string): boolean {
    const mn = mnemonic.toUpperCase();
    return mn === "RIM" || mn === "SIM" || this.base.knowsMnemonic(mnemonic);
  }

  lookup(
    mnemonic: string,
    operands: { type: string; value: string | number }[]
  ): OpcodeEntry | null {
    const mn = mnemonic.toUpperCase();

    // 8085-specific instructions
    if (operands.length === 0) {
      if (mn === "RIM") return { bytes: [0x20], cycles: 4 };
      if (mn === "SIM") return { bytes: [0x30], cycles: 4 };
    }

    return this.base.lookup(mnemonic, operands);
  }
}

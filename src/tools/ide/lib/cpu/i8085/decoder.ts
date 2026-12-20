/**
 * Intel 8085 instruction timing.
 *
 * The 8085 runs the 8080's instructions, and a good third of them in a
 * different number of T-states: its register moves and increments are a
 * state shorter, its stack and 16-bit ones a state or two longer, and a
 * conditional jump that is not taken stops after 7 where the 8080 always
 * takes 10. The counts are the 8085A datasheet's; MAME's i8085 core holds
 * the same ones (`lut_cycles_8085`).
 *
 * Ten opcodes Intel left undocumented do something of their own on an 8085
 * (DSUB, ARHL, RDEL, LDHI, LDSI, RSTV, SHLX, JNK, LHLX, JK). The core still
 * runs them as the 8080 does - a NOP, a JMP, a RET or a CALL - so they keep
 * that instruction's timing here.
 */
import { OPCODES_8080, type OpcodeEntry } from "@/tools/ide/lib/cpu/i8080/decoder";

function timing8085(opcode: number, as8080: OpcodeEntry): OpcodeEntry {
  const source = opcode & 0x07;
  const destination = (opcode >> 3) & 0x07;

  if (opcode === 0x76) return { tStates: 5 }; // HLT
  if ((opcode & 0xc0) === 0x40 && source !== 6 && destination !== 6) return { tStates: 4 }; // MOV r,r
  if ((opcode & 0xc7) === 0x03) return { tStates: 6 }; // INX, DCX
  if ((opcode & 0xc6) === 0x04 && destination !== 6) return { tStates: 4 }; // INR r, DCR r
  if ((opcode & 0xc7) === 0xc0) return { tStates: 12, tStatesNotTaken: 6 }; // Rcc
  if ((opcode & 0xc7) === 0xc2) return { tStates: 10, tStatesNotTaken: 7 }; // Jcc
  if ((opcode & 0xc7) === 0xc4) return { tStates: 18, tStatesNotTaken: 9 }; // Ccc
  if ((opcode & 0xcf) === 0xc5) return { tStates: 12 }; // PUSH
  if ((opcode & 0xc7) === 0xc7) return { tStates: 12 }; // RST
  switch (opcode) {
    case 0xcd: // CALL
    case 0xdd: case 0xed: case 0xfd: // run as CALL
      return { tStates: 18 };
    case 0xe3: // XTHL
      return { tStates: 16 };
    case 0xe9: // PCHL
    case 0xf9: // SPHL
      return { tStates: 6 };
    default:
      return as8080;
  }
}

/** 8085 opcode table indexed by opcode byte (0x00-0xFF). */
export const OPCODES_8085: readonly OpcodeEntry[] = OPCODES_8080.map((entry, opcode) => timing8085(opcode, entry));

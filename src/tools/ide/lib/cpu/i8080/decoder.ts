/**
 * Intel 8080 Instruction Decoder
 *
 * Timing table for all 256 8080 opcodes: T-states when executed and, for the
 * conditional jumps, calls and returns, the count when the condition fails. The
 * mnemonics in the trailing comments are documentation only — the disassembler derives
 * its text from the opcode fields, and the assembler has its own table.
 */

export interface OpcodeEntry {
  /** T-states when executed (or taken for conditionals) */
  tStates: number;
  /** T-states when condition not taken (for Jcc, Ccc, Rcc) */
  tStatesNotTaken?: number;
}

/**
 * 8080 opcode table indexed by opcode byte (0x00-0xFF).
 */
export const OPCODES_8080: OpcodeEntry[] = [
  // 0x00 - 0x0F
  { tStates: 4 },   // 0x00 NOP
  { tStates: 10 },  // 0x01 LXI B,d16
  { tStates: 7 },   // 0x02 STAX B
  { tStates: 5 },   // 0x03 INX B
  { tStates: 5 },   // 0x04 INR B
  { tStates: 5 },   // 0x05 DCR B
  { tStates: 7 },   // 0x06 MVI B,d8
  { tStates: 4 },   // 0x07 RLC
  { tStates: 4 },   // 0x08 *NOP (undocumented)
  { tStates: 10 },  // 0x09 DAD B
  { tStates: 7 },   // 0x0A LDAX B
  { tStates: 5 },   // 0x0B DCX B
  { tStates: 5 },   // 0x0C INR C
  { tStates: 5 },   // 0x0D DCR C
  { tStates: 7 },   // 0x0E MVI C,d8
  { tStates: 4 },   // 0x0F RRC

  // 0x10 - 0x1F
  { tStates: 4 },   // 0x10 *NOP (undocumented)
  { tStates: 10 },  // 0x11 LXI D,d16
  { tStates: 7 },   // 0x12 STAX D
  { tStates: 5 },   // 0x13 INX D
  { tStates: 5 },   // 0x14 INR D
  { tStates: 5 },   // 0x15 DCR D
  { tStates: 7 },   // 0x16 MVI D,d8
  { tStates: 4 },   // 0x17 RAL
  { tStates: 4 },   // 0x18 *NOP (undocumented)
  { tStates: 10 },  // 0x19 DAD D
  { tStates: 7 },   // 0x1A LDAX D
  { tStates: 5 },   // 0x1B DCX D
  { tStates: 5 },   // 0x1C INR E
  { tStates: 5 },   // 0x1D DCR E
  { tStates: 7 },   // 0x1E MVI E,d8
  { tStates: 4 },   // 0x1F RAR

  // 0x20 - 0x2F
  { tStates: 4 },   // 0x20 *NOP (undocumented)
  { tStates: 10 },  // 0x21 LXI H,d16
  { tStates: 16 },  // 0x22 SHLD a16
  { tStates: 5 },   // 0x23 INX H
  { tStates: 5 },   // 0x24 INR H
  { tStates: 5 },   // 0x25 DCR H
  { tStates: 7 },   // 0x26 MVI H,d8
  { tStates: 4 },   // 0x27 DAA
  { tStates: 4 },   // 0x28 *NOP (undocumented)
  { tStates: 10 },  // 0x29 DAD H
  { tStates: 16 },  // 0x2A LHLD a16
  { tStates: 5 },   // 0x2B DCX H
  { tStates: 5 },   // 0x2C INR L
  { tStates: 5 },   // 0x2D DCR L
  { tStates: 7 },   // 0x2E MVI L,d8
  { tStates: 4 },   // 0x2F CMA

  // 0x30 - 0x3F
  { tStates: 4 },   // 0x30 *NOP (undocumented)
  { tStates: 10 },  // 0x31 LXI SP,d16
  { tStates: 13 },  // 0x32 STA a16
  { tStates: 5 },   // 0x33 INX SP
  { tStates: 10 },  // 0x34 INR M
  { tStates: 10 },  // 0x35 DCR M
  { tStates: 10 },  // 0x36 MVI M,d8
  { tStates: 4 },   // 0x37 STC
  { tStates: 4 },   // 0x38 *NOP (undocumented)
  { tStates: 10 },  // 0x39 DAD SP
  { tStates: 13 },  // 0x3A LDA a16
  { tStates: 5 },   // 0x3B DCX SP
  { tStates: 5 },   // 0x3C INR A
  { tStates: 5 },   // 0x3D DCR A
  { tStates: 7 },   // 0x3E MVI A,d8
  { tStates: 4 },   // 0x3F CMC

  // 0x40 - 0x4F: MOV B,r and MOV C,r
  { tStates: 5 },   // 0x40 MOV B,B
  { tStates: 5 },   // 0x41 MOV B,C
  { tStates: 5 },   // 0x42 MOV B,D
  { tStates: 5 },   // 0x43 MOV B,E
  { tStates: 5 },   // 0x44 MOV B,H
  { tStates: 5 },   // 0x45 MOV B,L
  { tStates: 7 },   // 0x46 MOV B,M
  { tStates: 5 },   // 0x47 MOV B,A
  { tStates: 5 },   // 0x48 MOV C,B
  { tStates: 5 },   // 0x49 MOV C,C
  { tStates: 5 },   // 0x4A MOV C,D
  { tStates: 5 },   // 0x4B MOV C,E
  { tStates: 5 },   // 0x4C MOV C,H
  { tStates: 5 },   // 0x4D MOV C,L
  { tStates: 7 },   // 0x4E MOV C,M
  { tStates: 5 },   // 0x4F MOV C,A

  // 0x50 - 0x5F: MOV D,r and MOV E,r
  { tStates: 5 },   // 0x50 MOV D,B
  { tStates: 5 },   // 0x51 MOV D,C
  { tStates: 5 },   // 0x52 MOV D,D
  { tStates: 5 },   // 0x53 MOV D,E
  { tStates: 5 },   // 0x54 MOV D,H
  { tStates: 5 },   // 0x55 MOV D,L
  { tStates: 7 },   // 0x56 MOV D,M
  { tStates: 5 },   // 0x57 MOV D,A
  { tStates: 5 },   // 0x58 MOV E,B
  { tStates: 5 },   // 0x59 MOV E,C
  { tStates: 5 },   // 0x5A MOV E,D
  { tStates: 5 },   // 0x5B MOV E,E
  { tStates: 5 },   // 0x5C MOV E,H
  { tStates: 5 },   // 0x5D MOV E,L
  { tStates: 7 },   // 0x5E MOV E,M
  { tStates: 5 },   // 0x5F MOV E,A

  // 0x60 - 0x6F: MOV H,r and MOV L,r
  { tStates: 5 },   // 0x60 MOV H,B
  { tStates: 5 },   // 0x61 MOV H,C
  { tStates: 5 },   // 0x62 MOV H,D
  { tStates: 5 },   // 0x63 MOV H,E
  { tStates: 5 },   // 0x64 MOV H,H
  { tStates: 5 },   // 0x65 MOV H,L
  { tStates: 7 },   // 0x66 MOV H,M
  { tStates: 5 },   // 0x67 MOV H,A
  { tStates: 5 },   // 0x68 MOV L,B
  { tStates: 5 },   // 0x69 MOV L,C
  { tStates: 5 },   // 0x6A MOV L,D
  { tStates: 5 },   // 0x6B MOV L,E
  { tStates: 5 },   // 0x6C MOV L,H
  { tStates: 5 },   // 0x6D MOV L,L
  { tStates: 7 },   // 0x6E MOV L,M
  { tStates: 5 },   // 0x6F MOV L,A

  // 0x70 - 0x7F: MOV M,r and MOV A,r
  { tStates: 7 },   // 0x70 MOV M,B
  { tStates: 7 },   // 0x71 MOV M,C
  { tStates: 7 },   // 0x72 MOV M,D
  { tStates: 7 },   // 0x73 MOV M,E
  { tStates: 7 },   // 0x74 MOV M,H
  { tStates: 7 },   // 0x75 MOV M,L
  { tStates: 7 },   // 0x76 HLT
  { tStates: 7 },   // 0x77 MOV M,A
  { tStates: 5 },   // 0x78 MOV A,B
  { tStates: 5 },   // 0x79 MOV A,C
  { tStates: 5 },   // 0x7A MOV A,D
  { tStates: 5 },   // 0x7B MOV A,E
  { tStates: 5 },   // 0x7C MOV A,H
  { tStates: 5 },   // 0x7D MOV A,L
  { tStates: 7 },   // 0x7E MOV A,M
  { tStates: 5 },   // 0x7F MOV A,A

  // 0x80 - 0x8F: ADD r, ADC r
  { tStates: 4 },   // 0x80 ADD B
  { tStates: 4 },   // 0x81 ADD C
  { tStates: 4 },   // 0x82 ADD D
  { tStates: 4 },   // 0x83 ADD E
  { tStates: 4 },   // 0x84 ADD H
  { tStates: 4 },   // 0x85 ADD L
  { tStates: 7 },   // 0x86 ADD M
  { tStates: 4 },   // 0x87 ADD A
  { tStates: 4 },   // 0x88 ADC B
  { tStates: 4 },   // 0x89 ADC C
  { tStates: 4 },   // 0x8A ADC D
  { tStates: 4 },   // 0x8B ADC E
  { tStates: 4 },   // 0x8C ADC H
  { tStates: 4 },   // 0x8D ADC L
  { tStates: 7 },   // 0x8E ADC M
  { tStates: 4 },   // 0x8F ADC A

  // 0x90 - 0x9F: SUB r, SBB r
  { tStates: 4 },   // 0x90 SUB B
  { tStates: 4 },   // 0x91 SUB C
  { tStates: 4 },   // 0x92 SUB D
  { tStates: 4 },   // 0x93 SUB E
  { tStates: 4 },   // 0x94 SUB H
  { tStates: 4 },   // 0x95 SUB L
  { tStates: 7 },   // 0x96 SUB M
  { tStates: 4 },   // 0x97 SUB A
  { tStates: 4 },   // 0x98 SBB B
  { tStates: 4 },   // 0x99 SBB C
  { tStates: 4 },   // 0x9A SBB D
  { tStates: 4 },   // 0x9B SBB E
  { tStates: 4 },   // 0x9C SBB H
  { tStates: 4 },   // 0x9D SBB L
  { tStates: 7 },   // 0x9E SBB M
  { tStates: 4 },   // 0x9F SBB A

  // 0xA0 - 0xAF: ANA r, XRA r
  { tStates: 4 },   // 0xA0 ANA B
  { tStates: 4 },   // 0xA1 ANA C
  { tStates: 4 },   // 0xA2 ANA D
  { tStates: 4 },   // 0xA3 ANA E
  { tStates: 4 },   // 0xA4 ANA H
  { tStates: 4 },   // 0xA5 ANA L
  { tStates: 7 },   // 0xA6 ANA M
  { tStates: 4 },   // 0xA7 ANA A
  { tStates: 4 },   // 0xA8 XRA B
  { tStates: 4 },   // 0xA9 XRA C
  { tStates: 4 },   // 0xAA XRA D
  { tStates: 4 },   // 0xAB XRA E
  { tStates: 4 },   // 0xAC XRA H
  { tStates: 4 },   // 0xAD XRA L
  { tStates: 7 },   // 0xAE XRA M
  { tStates: 4 },   // 0xAF XRA A

  // 0xB0 - 0xBF: ORA r, CMP r
  { tStates: 4 },   // 0xB0 ORA B
  { tStates: 4 },   // 0xB1 ORA C
  { tStates: 4 },   // 0xB2 ORA D
  { tStates: 4 },   // 0xB3 ORA E
  { tStates: 4 },   // 0xB4 ORA H
  { tStates: 4 },   // 0xB5 ORA L
  { tStates: 7 },   // 0xB6 ORA M
  { tStates: 4 },   // 0xB7 ORA A
  { tStates: 4 },   // 0xB8 CMP B
  { tStates: 4 },   // 0xB9 CMP C
  { tStates: 4 },   // 0xBA CMP D
  { tStates: 4 },   // 0xBB CMP E
  { tStates: 4 },   // 0xBC CMP H
  { tStates: 4 },   // 0xBD CMP L
  { tStates: 7 },   // 0xBE CMP M
  { tStates: 4 },   // 0xBF CMP A

  // 0xC0 - 0xCF
  { tStates: 11, tStatesNotTaken: 5 },  // 0xC0 RNZ
  { tStates: 10 },  // 0xC1 POP B
  { tStates: 10 },  // 0xC2 JNZ a16
  { tStates: 10 },  // 0xC3 JMP a16
  { tStates: 17, tStatesNotTaken: 11 }, // 0xC4 CNZ a16
  { tStates: 11 },  // 0xC5 PUSH B
  { tStates: 7 },   // 0xC6 ADI d8
  { tStates: 11 },  // 0xC7 RST 0
  { tStates: 11, tStatesNotTaken: 5 },  // 0xC8 RZ
  { tStates: 10 },  // 0xC9 RET
  { tStates: 10 },  // 0xCA JZ a16
  { tStates: 10 },  // 0xCB *JMP a16 (undocumented)
  { tStates: 17, tStatesNotTaken: 11 }, // 0xCC CZ a16
  { tStates: 17 },  // 0xCD CALL a16
  { tStates: 7 },   // 0xCE ACI d8
  { tStates: 11 },  // 0xCF RST 1

  // 0xD0 - 0xDF
  { tStates: 11, tStatesNotTaken: 5 },  // 0xD0 RNC
  { tStates: 10 },  // 0xD1 POP D
  { tStates: 10 },  // 0xD2 JNC a16
  { tStates: 10 },  // 0xD3 OUT d8
  { tStates: 17, tStatesNotTaken: 11 }, // 0xD4 CNC a16
  { tStates: 11 },  // 0xD5 PUSH D
  { tStates: 7 },   // 0xD6 SUI d8
  { tStates: 11 },  // 0xD7 RST 2
  { tStates: 11, tStatesNotTaken: 5 },  // 0xD8 RC
  { tStates: 10 },  // 0xD9 *RET (undocumented)
  { tStates: 10 },  // 0xDA JC a16
  { tStates: 10 },  // 0xDB IN d8
  { tStates: 17, tStatesNotTaken: 11 }, // 0xDC CC a16
  { tStates: 17 },  // 0xDD *CALL a16 (undocumented)
  { tStates: 7 },   // 0xDE SBI d8
  { tStates: 11 },  // 0xDF RST 3

  // 0xE0 - 0xEF
  { tStates: 11, tStatesNotTaken: 5 },  // 0xE0 RPO
  { tStates: 10 },  // 0xE1 POP H
  { tStates: 10 },  // 0xE2 JPO a16
  { tStates: 18 },  // 0xE3 XTHL
  { tStates: 17, tStatesNotTaken: 11 }, // 0xE4 CPO a16
  { tStates: 11 },  // 0xE5 PUSH H
  { tStates: 7 },   // 0xE6 ANI d8
  { tStates: 11 },  // 0xE7 RST 4
  { tStates: 11, tStatesNotTaken: 5 },  // 0xE8 RPE
  { tStates: 5 },   // 0xE9 PCHL
  { tStates: 10 },  // 0xEA JPE a16
  { tStates: 5 },   // 0xEB XCHG
  { tStates: 17, tStatesNotTaken: 11 }, // 0xEC CPE a16
  { tStates: 17 },  // 0xED *CALL a16 (undocumented)
  { tStates: 7 },   // 0xEE XRI d8
  { tStates: 11 },  // 0xEF RST 5

  // 0xF0 - 0xFF
  { tStates: 11, tStatesNotTaken: 5 },  // 0xF0 RP
  { tStates: 10 },  // 0xF1 POP PSW
  { tStates: 10 },  // 0xF2 JP a16
  { tStates: 4 },   // 0xF3 DI
  { tStates: 17, tStatesNotTaken: 11 }, // 0xF4 CP a16
  { tStates: 11 },  // 0xF5 PUSH PSW
  { tStates: 7 },   // 0xF6 ORI d8
  { tStates: 11 },  // 0xF7 RST 6
  { tStates: 11, tStatesNotTaken: 5 },  // 0xF8 RM
  { tStates: 5 },   // 0xF9 SPHL
  { tStates: 10 },  // 0xFA JM a16
  { tStates: 4 },   // 0xFB EI
  { tStates: 17, tStatesNotTaken: 11 }, // 0xFC CM a16
  { tStates: 17 },  // 0xFD *CALL a16 (undocumented)
  { tStates: 7 },   // 0xFE CPI d8
  { tStates: 11 },  // 0xFF RST 7
];

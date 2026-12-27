/**
 * Motorola 6800 CPU Module
 *
 * The 6800's definition: what the registry needs to offer it. The parts it is
 * made of are imported from their own files beside this one.
 *
 * The 6800 is notable for its dual-accumulator architecture (ACCA/ACCB) and
 * big-endian byte ordering — making it architecturally distinct from both the
 * Intel 8080 family and the MOS 6502 (which was designed by ex-Motorola engineers).
 */
import type { CpuDefinition, RegisterDisplayGroup } from '@/tools/ide/lib/types/cpu-definition';
import { M6800CPU } from './emulator';
import { M6800OpcodeTable } from './assembler';
import { disassemble6800 } from './disassembler';
import { m6800MotorolaProfile, m6800AsProfile } from './syntax';
import { m6800Instructions } from './docs';
import { hexByteU as hexByte, hexWordU as hexWord } from '@/tools/ide/lib/hex';
import { flagRows } from "@/tools/ide/lib/cpu/register-access";

export const cpuDefinition: CpuDefinition = {
  id: "m6800",
  name: "Motorola 6800",
  endianness: "big",

  createEmulator: (id, bus) => new M6800CPU(id, bus),
  createOpcodeTable: () => new M6800OpcodeTable(),
  disassemble: disassemble6800,

  syntaxProfiles: [m6800MotorolaProfile, m6800AsProfile],
  defaultSyntax: m6800MotorolaProfile,

  monacoLanguageId: "asm6800",
  monacoLanguage: {
    keywords: [
      "LDAA", "LDAB", "STAA", "STAB", "ADDA", "ADDB", "ADCA", "ADCB",
      "SUBA", "SUBB", "SBCA", "SBCB", "ANDA", "ANDB", "ORAA", "ORAB",
      "EORA", "EORB", "CMPA", "CMPB", "BITA", "BITB",
      "INCA", "INCB", "DECA", "DECB", "COMA", "COMB", "NEGA", "NEGB",
      "TSTA", "TSTB", "CLRA", "CLRB",
      "ASLA", "ASLB", "ASRA", "ASRB", "LSRA", "LSRB", "ROLA", "ROLB",
      "RORA", "RORB", "TAB", "TBA", "TAP", "TPA", "PSHA", "PSHB",
      "PULA", "PULB", "DAA", "ABA", "SBA", "CBA",
      "INC", "DEC", "COM", "NEG", "TST", "CLR", "ASL", "ASR",
      "LSR", "ROL", "ROR",
      "LDS", "STS", "LDX", "STX", "INX", "DEX", "CPX", "TXS", "TSX", "INS", "DES",
      "BRA", "BEQ", "BNE", "BCC", "BCS", "BPL", "BMI", "BVC", "BVS",
      "BGE", "BGT", "BLE", "BLT", "BHI", "BLS", "BSR",
      "JMP", "JSR", "RTS", "RTI", "SWI", "WAI", "NOP",
      "CLC", "SEC", "CLI", "SEI", "CLV", "SEV",
    ],
    registers: ["A", "B", "IX", "SP", "PC", "CCR"],
    directives: [
      "ORG", "EQU", "FCB", "FDB", "FCC", "RMB", "END",
    ],
    tokenizer: {
      root: [
        [/;.*$/, "comment"],
        [/\*.*$/, "comment"],
        [/[a-zA-Z_][a-zA-Z0-9_]*:/, "type.identifier"],
        [/\$[0-9A-Fa-f]+/, "number.hex"],
        [/%[01]+/, "number.binary"],
        [/[0-9]+/, "number"],
        [/"[^"]*"/, "string"],
        [/'[^']*'/, "string"],
        [/#/, "delimiter"],
        [
          /[a-zA-Z_][a-zA-Z0-9_]*/,
          {
            cases: {
              "@keywords": "keyword",
              "@registers": "variable.predefined",
              "@directives": "keyword.directive",
              "@default": "identifier",
            },
          },
        ],
      ],
    },
  },

  instructionDocs: m6800Instructions,

  registerNames: ["ACCA", "ACCB", "IX", "SP", "PC"],

  formatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[] {
    const ccr = Number(state.ccr);
    return [
      {
        label: "Accumulators",
        entries: [
          { name: "ACCA", value: hexByte(state.a), width: "byte", key: "a" },
          { name: "ACCB", value: hexByte(state.b), width: "byte", key: "b" },
        ],
      },
      {
        label: "Pointers",
        entries: [
          { name: "IX", value: hexWord(state.ix), width: "word" },
          { name: "SP", value: hexWord(state.sp), width: "word" },
          { name: "PC", value: hexWord(state.pc), width: "word" },
        ],
      },
      {
        label: "Flags",
        entries: flagRows("ccr", ccr, [["H", 5], ["I", 4], ["N", 3], ["Z", 2], ["V", 1], ["C", 0]]),
      },
    ];
  },
};
